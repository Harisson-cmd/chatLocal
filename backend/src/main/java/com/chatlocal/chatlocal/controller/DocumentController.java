package com.chatlocal.chatlocal.controller;

import com.chatlocal.chatlocal.dto.DocumentReponse;
import com.chatlocal.chatlocal.dto.FichierTelechargement;
import com.chatlocal.chatlocal.dto.PageDocuments;
import com.chatlocal.chatlocal.security.UtilisateurCourant;
import com.chatlocal.chatlocal.service.DocumentService;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.net.URI;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DocumentService documentService;
    private final UtilisateurCourant utilisateurCourant;

    public DocumentController(DocumentService documentService, UtilisateurCourant utilisateurCourant) {
        this.documentService = documentService;
        this.utilisateurCourant = utilisateurCourant;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentReponse> deposer(@RequestParam("fichier") MultipartFile fichier) {
        DocumentReponse reponse = documentService.deposer(fichier, utilisateurCourant.courant());
        return ResponseEntity.created(URI.create("/api/documents/" + reponse.id() + "/download")).body(reponse);
    }

    @GetMapping
    public PageDocuments lister(@RequestParam(defaultValue = "0") int page,
                                @RequestParam(defaultValue = "20") int size) {
        return documentService.lister(page, size);
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> telecharger(@PathVariable Long id) {
        FichierTelechargement fichier = documentService.preparerTelechargement(id);

        MediaType type;
        try {
            type = MediaType.parseMediaType(fichier.type());
        } catch (InvalidMediaTypeException e) {
            type = MediaType.APPLICATION_OCTET_STREAM;
        }

        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(fichier.nom(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(type)
                .contentLength(fichier.taille())
                .body(fichier.ressource());
    }
}