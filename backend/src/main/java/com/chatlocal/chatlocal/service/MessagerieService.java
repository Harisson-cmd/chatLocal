package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.entity.Conversation;
import com.chatlocal.chatlocal.entity.Document;
import com.chatlocal.chatlocal.entity.Message;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.repository.ConversationRepository;
import com.chatlocal.chatlocal.repository.DocumentRepository;
import com.chatlocal.chatlocal.repository.MessageRepository;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import com.chatlocal.chatlocal.websocket.MessageWs;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** Enregistrement des messages reçus par WebSocket et rattrapage après une coupure. */
@Service
public class MessagerieService {

    private static final int CONTENU_MAX = 4000;
    private static final int RATTRAPAGE_MAX = 1000;

    /** Résultat d'un envoi : le message, s'il vient d'être créé, et les utilisateurs de la conversation. */
    public record Envoi(MessageWs.Message message, boolean nouveau, List<Long> participantsIds) {
    }

    private final MessageRepository messages;
    private final ConversationRepository conversations;
    private final UtilisateurRepository utilisateurs;
    private final DocumentRepository documents;

    public MessagerieService(MessageRepository messages, ConversationRepository conversations,
                             UtilisateurRepository utilisateurs, DocumentRepository documents) {
        this.messages = messages;
        this.conversations = conversations;
        this.utilisateurs = utilisateurs;
        this.documents = documents;
    }

    /**
     * Enregistre un message. Si l'idClient existe déjà (renvoi après une coupure),
     * renvoie le message existant sans rien créer.
     */
    @Transactional
    public Envoi enregistrer(Long auteurId, MessageWs.Entree e) {
        if (e.idClient() == null || e.idClient().isBlank() || e.idClient().length() > 36) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "idClient obligatoire (UUID)");
        }
        if (e.conversationId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "conversationId obligatoire");
        }

        Message existant = messages.findByIdClient(e.idClient()).orElse(null);
        if (existant != null) {
            if (!existant.getAuteur().getId().equals(auteurId)) {
                throw new ApiException(HttpStatus.CONFLICT, "idClient déjà utilisé");
            }
            return new Envoi(versWs(existant), false, idsParticipants(existant.getConversation()));
        }

        Conversation conversation = conversations.findById(e.conversationId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Conversation introuvable"));
        boolean participe = conversation.getParticipants().stream().anyMatch(u -> u.getId().equals(auteurId));
        if (!participe) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Conversation introuvable");
        }

        String contenu = e.contenu() == null ? "" : e.contenu().strip();
        if (contenu.isEmpty() && e.documentId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message vide");
        }
        if (contenu.length() > CONTENU_MAX) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message trop long (" + CONTENU_MAX + " caractères maximum)");
        }

        Document document = null;
        if (e.documentId() != null) {
            document = documents.findById(e.documentId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document introuvable"));
        }

        Utilisateur auteur = utilisateurs.findById(auteurId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Utilisateur introuvable"));

        Message message = new Message(e.idClient(), conversation, auteur, contenu.isEmpty() ? null : contenu, document);
        message = messages.saveAndFlush(message); // écrit tout de suite en base : rien n'est perdu en cas de coupure
        conversation.setDateDerniereActivite(LocalDateTime.now());

        return new Envoi(versWs(message), true, idsParticipants(conversation));
    }

    /** Appelé après un conflit d'idClient (deux envois simultanés) : retrouve le message déjà enregistré. */
    @Transactional(readOnly = true)
    public Envoi retrouver(Long auteurId, String idClient) {
        Message m = messages.findByIdClient(idClient)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "Enregistrement impossible"));
        if (!m.getAuteur().getId().equals(auteurId)) {
            throw new ApiException(HttpStatus.CONFLICT, "idClient déjà utilisé");
        }
        return new Envoi(versWs(m), false, idsParticipants(m.getConversation()));
    }

    /** Messages écrits par d'autres dans les conversations de l'utilisateur, d'identifiant supérieur à dernierId. */
    @Transactional(readOnly = true)
    public List<MessageWs.Message> manquesPour(Long userId, long dernierId) {
        return messages.manquesPour(userId, dernierId, PageRequest.of(0, RATTRAPAGE_MAX))
                .stream().map(this::versWs).toList();
    }

    private List<Long> idsParticipants(Conversation c) {
        return c.getParticipants().stream().map(Utilisateur::getId).toList();
    }

    private MessageWs.Message versWs(Message m) {
        Document d = m.getDocument();
        MessageWs.DocumentResume doc = d == null ? null
                : new MessageWs.DocumentResume(d.getId(), d.getNomFichier(), d.getTypeMime(), d.getTailleOctets());
        return new MessageWs.Message(m.getId(), m.getIdClient(), m.getConversation().getId(),
                m.getAuteur().getId(), m.getContenu(),
                DateTimeFormatter.ISO_LOCAL_DATE_TIME.format(m.getDateEnvoi()),
                m.getStatut().name(), doc);
    }
}