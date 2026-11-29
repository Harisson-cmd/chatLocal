package com.chatlocal.chatlocal.dto;

public record DocumentReponse(
        Long id,
        String nomFichier,
        String typeMime,
        long tailleOctets,
        String dateDepot,
        Long auteurId,
        String auteurNom) {
}