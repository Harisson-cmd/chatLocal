package com.chatlocal.chatlocal.dto;

import org.springframework.core.io.Resource;

public record FichierTelechargement(
        Resource ressource,
        String nom,
        String type,
        long taille) {
}
