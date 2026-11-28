package com.chatlocal.chatlocal.websocket;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Formats JSON échangés sur le WebSocket (voir docs/API.md, partie « Temps réel »). */
public final class MessageWs {

    private MessageWs() {
    }

    /** Client vers serveur. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Entree(String type, String idClient, Long conversationId, String contenu, Long documentId) {
    }

    public record DocumentResume(Long id, String nomFichier, String typeMime, long tailleOctets) {
    }

    /** Objet « message » du contrat. */
    public record Message(Long id, String idClient, Long conversationId, Long auteurId, String contenu,
                          String dateEnvoi, String statut, DocumentResume document) {
    }

    /** Serveur vers client : confirmation à l'expéditeur. */
    public record Ack(String type, String idClient, Long id, String dateEnvoi, String statut) {
        public static Ack de(Message m) {
            return new Ack("ACK", m.idClient(), m.id(), m.dateEnvoi(), m.statut());
        }
    }

    /** Serveur vers client : nouveau message. */
    public record Envoi(String type, Message message) {
        public static Envoi de(Message m) {
            return new Envoi("MESSAGE", m);
        }
    }

    /** Serveur vers client : erreur sur un envoi. */
    public record Erreur(String type, String idClient, String message) {
        public static Erreur de(String idClient, String message) {
            return new Erreur("ERREUR", idClient, message);
        }
    }
}