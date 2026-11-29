package com.chatlocal.chatlocal.controller;

import com.chatlocal.chatlocal.dto.UtilisateurDto;
import com.chatlocal.chatlocal.entity.StatutCompte;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import com.chatlocal.chatlocal.security.UtilisateurCourant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UtilisateurController {

    private final UtilisateurCourant utilisateurCourant;
    private final UtilisateurRepository utilisateurRepository;

    public UtilisateurController(UtilisateurCourant utilisateurCourant, UtilisateurRepository utilisateurRepository) {
        this.utilisateurCourant = utilisateurCourant;
        this.utilisateurRepository = utilisateurRepository;
    }

    @GetMapping
    public List<UtilisateurDto> lister(@RequestParam(required = false) String q) {
        Long monId = utilisateurCourant.courant().getId();
        String recherche = (q == null) ? "" : q.trim();
        return utilisateurRepository
                .findByStatutAndIdNotAndNomContainingIgnoreCaseOrderByNomAsc(StatutCompte.ACTIF, monId, recherche)
                .stream()
                .map(UtilisateurDto::from)
                .toList();
    }
}