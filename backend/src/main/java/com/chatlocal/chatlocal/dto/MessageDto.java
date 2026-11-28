package com.chatlocal.chatlocal.dto;

import com.chatlocal.chatlocal.entity.Message;
import com.chatlocal.chatlocal.entity.StatutMessage;

import java.time.LocalDateTime;

public record MessageDto(
        Long id,
        String idClient,
        Long conversationId,
        Long auteurId,
        String contenu,
        LocalDateTime dateEnvoi,
        StatutMessage statut,
        DocumentResume document
) {
    public static MessageDto from(Message m) {
        return new MessageDto(
                m.getId(),
                m.getIdClient(),
                m.getConversation().getId(),
                m.getAuteur().getId(),
                m.getContenu(),
                m.getDateEnvoi(),
                m.getStatut(),
                m.getDocument() == null ? null : DocumentResume.from(m.getDocument()));
    }
}
