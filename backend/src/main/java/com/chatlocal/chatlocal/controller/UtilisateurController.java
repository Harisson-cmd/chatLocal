package com.chatlocal.chatlocal.controller;

import com.chatlocal.chatlocal.dto.UtilisateurDto;
import com.chatlocal.chatlocal.security.UtilisateurCourant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UtilisateurController {

    private final UtilisateurCourant utilisateurCourant;

    public UtilisateurController(UtilisateurCourant utilisateurCourant) {
        this.utilisateurCourant = utilisateurCourant;
    }

    @GetMapping("/me")
    public UtilisateurDto moi() {
        return UtilisateurDto.from(utilisateurCourant.courant());
    }
}