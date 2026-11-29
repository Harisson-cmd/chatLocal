package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.dto.DocumentReponse;
import com.chatlocal.chatlocal.dto.FichierTelechargement;
import com.chatlocal.chatlocal.entity.Document;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.repository.DocumentRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DocumentService {

    // extension autorisée -> premiers octets attendus dans le fichier
    private static final Map<String, byte[]> TYPES_AUTORISES = Map.of(
            ".pdf", "%PDF".getBytes(StandardCharsets.US_ASCII),
            ".docx", new byte[]{'P', 'K'},
            ".pptx", new byte[]{'P', 'K'},
            ".xlsx", new byte[]{'P', 'K'},
            ".zip", new byte[]{'P', 'K'},
            ".png", new byte[]{(byte) 0x89, 'P', 'N', 'G'},
            ".jpg", new byte[]{(byte) 0xFF, (byte) 0xD8},
            ".jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8},
            ".txt", new byte[0]);

    private final DocumentRepository documentRepository;
    private final StockageService stockageService;
    private final long tailleMax;

    public DocumentService(DocumentRepository documentRepository,
                           StockageService stockageService,
                           @Value("${app.upload.max-size-bytes}") long tailleMax) {
        this.documentRepository = documentRepository;
        this.stockageService = stockageService;
        this.tailleMax = tailleMax;
    }

    @Transactional
    public DocumentReponse deposer(MultipartFile fichier, Utilisateur auteur) {
        if (fichier == null || fichier.isEmpty()) {
            throw erreur(400, "Le fichier est vide.");
        }
        if (fichier.getSize() > tailleMax) {
            throw erreur(413, "Fichier trop volumineux (maximum " + tailleMax / 1024 / 1024 + " Mo).");
        }

        String nom = nettoyerNom(fichier.getOriginalFilename());
        String extension = extension(nom);
        verifierType(fichier, extension);

        String nomDisque = stockageService.enregistrer(fichier, extension);
        try {
            Document document = new Document(nom, nomDisque, typeSur(fichier.getContentType()),
                    fichier.getSize(), auteur);
            return versReponse(documentRepository.saveAndFlush(document));
        } catch (RuntimeException e) {
            stockageService.supprimer(nomDisque);
            throw e;
        }
    }

    @Transactional(readOnly = true)
    public Page<DocumentReponse> lister(Pageable pageable) {
        return documentRepository.findAll(pageable).map(this::versReponse);
    }

    @Transactional(readOnly = true)
    public FichierTelechargement preparerTelechargement(Long id) {
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> erreur(404, "Document introuvable : " + id));
        Resource ressource = stockageService.charger(document.getCheminStockage());
        return new FichierTelechargement(ressource, document.getNomFichier(),
                document.getTypeMime(), document.getTailleOctets());
    }

    private void verifierType(MultipartFile fichier, String extension) {
        byte[] signature = TYPES_AUTORISES.get(extension);
        if (signature == null) {
            throw erreur(415, "Type de fichier non autorisé. Types acceptés : "
                    + String.join(", ", TYPES_AUTORISES.keySet()));
        }
        try (InputStream in = fichier.getInputStream()) {
            byte[] debut = in.readNBytes(signature.length);
            if (!Arrays.equals(debut, signature)) {
                throw erreur(415, "Le contenu du fichier ne correspond pas à son extension.");
            }
        } catch (IOException e) {
            throw erreur(500, "Erreur lors de la lecture du fichier.");
        }
    }

    private String nettoyerNom(String brut) {
        if (brut == null) {
            return "";
        }
        // (char) 92 = antislash, pour les chemins envoyés depuis Windows
        int coupe = Math.max(brut.lastIndexOf('/'), brut.lastIndexOf((char) 92));
        String nom = brut.substring(coupe + 1)
                .chars()
                .filter(c -> !Character.isISOControl(c))
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                .toString()
                .trim();
        return nom.length() > 255 ? nom.substring(nom.length() - 255) : nom;
    }

    private String extension(String nom) {
        int i = nom.lastIndexOf('.');
        return i < 0 ? "" : nom.substring(i).toLowerCase(Locale.ROOT);
    }

    private String typeSur(String type) {
        try {
            return MediaType.parseMediaType(type).toString();
        } catch (Exception e) {
            return MediaType.APPLICATION_OCTET_STREAM_VALUE;
        }
    }

    private DocumentReponse versReponse(Document d) {
        return new DocumentReponse(d.getId(), d.getNomFichier(), d.getTypeMime(), d.getTailleOctets(),
                d.getDateDepot(), d.getAuteur().getNom());
    }

    private ResponseStatusException erreur(int code, String message) {
        return new ResponseStatusException(HttpStatusCode.valueOf(code), message);
    }
}
