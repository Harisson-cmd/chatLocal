package com.chatlocal.chatlocal.dto;

import com.chatlocal.chatlocal.entity.Document;

public record DocumentResume(Long id, String nomFichier, String typeMime, long tailleOctets) {
    public static DocumentResume from(Document d) {
        return new DocumentResume(d.getId(), d.getNomFichier(), d.getTypeMime(), d.getTailleOctets());
    }
}
