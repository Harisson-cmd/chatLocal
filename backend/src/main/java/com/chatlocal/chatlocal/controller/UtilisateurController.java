package com.chatlocal.chatlocal.controller;

import com.chatlocal.chatlocal.dto.UtilisateurDto;
import com.chatlocal.chatlocal.security.UtilisateurCourant;
import com.chatlocal.chatlocal.service.UtilisateurService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UtilisateurController {

    private final UtilisateurCourant utilisateurCourant;
    private final UtilisateurService utilisateurService;

    public UtilisateurController(UtilisateurCourant utilisateurCourant, UtilisateurService utilisateurService) {
        this.utilisateurCourant = utilisateurCourant;
        this.utilisateurService = utilisateurService;
    }

    @GetMapping("/me")
    public UtilisateurDto moi() {
        return UtilisateurDto.from(utilisateurCourant.courant());
    }

    @GetMapping
    public List<UtilisateurDto> lister(@RequestParam(required = false) String q) {
        return utilisateurService.autresUtilisateurs(utilisateurCourant.courant().getId(), q);
    }
}