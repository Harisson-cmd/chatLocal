package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.dto.UtilisateurDto;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UtilisateurService {

    private final UtilisateurRepository utilisateurRepository;

    public UtilisateurService(UtilisateurRepository utilisateurRepository) {
        this.utilisateurRepository = utilisateurRepository;
    }

    @Transactional(readOnly = true)
    public List<UtilisateurDto> autresUtilisateurs(Long moiId, String recherche) {
        String q = recherche == null ? "" : recherche.trim();
        return utilisateurRepository.autresActifs(moiId, q).stream()
                .map(UtilisateurDto::from)
                .toList();
    }
}