package com.chatlocal.chatlocal.dto;

import java.time.LocalDateTime;

public record DocumentReponse(
        Long id,
        String nom,
        String type,
        long taille,
        LocalDateTime dateDepot,
        String auteurNom) {
}
