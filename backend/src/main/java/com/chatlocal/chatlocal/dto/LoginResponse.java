package com.chatlocal.chatlocal.dto;

public record LoginResponse(
        String token,
        UtilisateurDto utilisateur
) {
}