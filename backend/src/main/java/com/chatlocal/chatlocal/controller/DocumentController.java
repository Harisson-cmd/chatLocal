package com.chatlocal.chatlocal.controller;

import com.chatlocal.chatlocal.dto.DocumentReponse;
import com.chatlocal.chatlocal.dto.FichierTelechargement;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.service.DocumentService;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.data.web.PagedModel;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentReponse> deposer(@RequestParam("fichier") MultipartFile fichier) {
        DocumentReponse reponse = documentService.deposer(fichier, courant());
        URI emplacement = URI.create("/api/documents/" + reponse.id() + "/download");
        return ResponseEntity.created(emplacement).body(reponse);
    }

    @GetMapping
    public PagedModel<DocumentReponse> lister(
            @PageableDefault(size = 20, sort = "dateDepot", direction = Sort.Direction.DESC) Pageable pageable) {
        return new PagedModel<>(documentService.lister(pageable));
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

    // à remplacer par l'appel de Lélie (Utilisateur courant()) dès qu'il est fusionné
    private Utilisateur courant() {
        return (Utilisateur) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
    }
}
