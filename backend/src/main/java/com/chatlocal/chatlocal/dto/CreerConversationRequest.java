package com.chatlocal.chatlocal.dto;

import jakarta.validation.constraints.NotNull;

public record CreerConversationRequest(@NotNull Long destinataireId) {
}
