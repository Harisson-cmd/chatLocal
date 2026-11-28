package com.chatlocal.chatlocal.websocket;

import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.service.MessagerieService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Gère les connexions /ws : réception des messages, confirmation (ACK), diffusion et rattrapage. */
@Component
public class ChatWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(ChatWebSocketHandler.class);

    /** utilisateur -> (identifiant de session -> session). Un utilisateur peut avoir plusieurs appareils. */
    private final Map<Long, Map<String, WebSocketSession>> connectes = new ConcurrentHashMap<>();

    private final MessagerieService service;
    private final ObjectMapper mapper;

    public ChatWebSocketHandler(MessagerieService service, ObjectMapper mapper) {
        this.service = service;
        this.mapper = mapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession brute) {
        Long userId = (Long) brute.getAttributes().get("userId");
        long dernierId = (Long) brute.getAttributes().get("dernierId");

        // Envois protégés : un seul thread à la fois par session, 10 s maximum, 512 Ko en attente maximum.
        WebSocketSession session = new ConcurrentWebSocketSessionDecorator(brute, 10_000, 512 * 1024);
        connectes.computeIfAbsent(userId, k -> new ConcurrentHashMap<>()).put(brute.getId(), session);

        // Rattrapage : seulement si le client en a déjà vu (dernierId > 0).
        if (dernierId > 0) {
            try {
                for (MessageWs.Message m : service.manquesPour(userId, dernierId)) {
                    envoyer(session, MessageWs.Envoi.de(m));
                }
            } catch (Exception e) {
                log.error("Rattrapage impossible pour l'utilisateur {}", userId, e);
            }
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession brute, TextMessage texte) {
        Long userId = (Long) brute.getAttributes().get("userId");
        WebSocketSession session = connectes.getOrDefault(userId, Map.of()).getOrDefault(brute.getId(), brute);

        MessageWs.Entree entree;
        try {
            entree = mapper.readValue(texte.getPayload(), MessageWs.Entree.class);
        } catch (Exception e) {
            envoyer(session, MessageWs.Erreur.de(null, "Message illisible"));
            return;
        }
        if (!"MESSAGE".equals(entree.type())) {
            envoyer(session, MessageWs.Erreur.de(entree.idClient(), "Type de message inconnu"));
            return;
        }

        MessagerieService.Envoi envoi;
        try {
            try {
                envoi = service.enregistrer(userId, entree);
            } catch (DataIntegrityViolationException e) {
                // Même idClient reçu deux fois en même temps : on renvoie le message déjà enregistré.
                envoi = service.retrouver(userId, entree.idClient());
            }
        } catch (ApiException e) {
            envoyer(session, MessageWs.Erreur.de(entree.idClient(), e.getMessage()));
            return;
        } catch (Exception e) {
            log.error("Erreur à l'enregistrement d'un message", e);
            envoyer(session, MessageWs.Erreur.de(entree.idClient(), "Erreur du serveur, réessayez"));
            return;
        }

        envoyer(session, MessageWs.Ack.de(envoi.message()));

        // Un renvoi déjà enregistré n'est pas rediffusé : les autres l'ont déjà reçu (ou le rattraperont).
        if (envoi.nouveau()) {
            diffuser(envoi.participantsIds(), envoi.message(), brute.getId());
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession brute, CloseStatus status) {
        retirer(brute);
    }

    @Override
    public void handleTransportError(WebSocketSession brute, Throwable exception) {
        log.debug("Erreur de transport : {}", exception.toString());
        retirer(brute);
    }

    private void retirer(WebSocketSession brute) {
        Long userId = (Long) brute.getAttributes().get("userId");
        if (userId == null) {
            return;
        }
        Map<String, WebSocketSession> sessions = connectes.get(userId);
        if (sessions != null) {
            sessions.remove(brute.getId());
            if (sessions.isEmpty()) {
                connectes.remove(userId, sessions);
            }
        }
    }

    /** Envoie le message à tous les appareils des participants, sauf à l'appareil d'origine (qui reçoit l'ACK). */
    private void diffuser(List<Long> participants, MessageWs.Message message, String sessionOrigine) {
        MessageWs.Envoi enveloppe = MessageWs.Envoi.de(message);
        for (Long id : participants) {
            Map<String, WebSocketSession> sessions = connectes.get(id);
            if (sessions == null) {
                continue;
            }
            for (WebSocketSession s : sessions.values()) {
                if (!s.getId().equals(sessionOrigine)) {
                    envoyer(s, enveloppe);
                }
            }
        }
    }

    private void envoyer(WebSocketSession session, Object contenu) {
        try {
            if (session.isOpen()) {
                session.sendMessage(new TextMessage(mapper.writeValueAsString(contenu)));
            }
        } catch (Exception e) {
            log.warn("Envoi impossible vers la session {} : {}", session.getId(), e.toString());
        }
    }
}