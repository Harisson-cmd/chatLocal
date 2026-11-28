package com.chatlocal.chatlocal.dto;

import java.time.LocalDateTime;

public record ConversationDto(
        Long id,
        LocalDateTime dateCreation,
        InterlocuteurDto interlocuteur,
        MessageDto dernierMessage
) {
}
