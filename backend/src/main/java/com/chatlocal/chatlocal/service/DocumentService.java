package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.dto.DocumentReponse;
import com.chatlocal.chatlocal.dto.FichierTelechargement;
import com.chatlocal.chatlocal.dto.PageDocuments;
import com.chatlocal.chatlocal.entity.Document;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.repository.DocumentRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;

@Service
public class DocumentService {

    private static final byte[] ZIP = {'P', 'K'};
    private static final byte[] OLE = {(byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8};

    // extension autorisée -> premiers octets attendus dans le fichier (voir docs/API.md)
    private static final Map<String, byte[]> TYPES_AUTORISES = Map.ofEntries(
            Map.entry(".pdf", "%PDF".getBytes(StandardCharsets.US_ASCII)),
            Map.entry(".doc", OLE),
            Map.entry(".docx", ZIP),
            Map.entry(".ppt", OLE),
            Map.entry(".pptx", ZIP),
            Map.entry(".xls", OLE),
            Map.entry(".xlsx", ZIP),
            Map.entry(".txt", new byte[0]),
            Map.entry(".jpg", JPEG),
            Map.entry(".jpeg", JPEG),
            Map.entry(".png", new byte[]{(byte) 0x89, 'P', 'N', 'G'}));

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
            throw new ApiException(HttpStatus.BAD_REQUEST, "Le fichier est vide.");
        }
        if (fichier.getSize() > tailleMax) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Fichier trop volumineux (maximum " + tailleMax / 1024 / 1024 + " Mo).");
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
    public PageDocuments lister(int page, int size) {
        int p = Math.max(0, page);
        int s = Math.min(Math.max(1, size), 50);
        Page<Document> resultat = documentRepository.findAllByOrderByDateDepotDesc(PageRequest.of(p, s));
        return new PageDocuments(p, s, resultat.getTotalElements(),
                resultat.getContent().stream().map(this::versReponse).toList());
    }

    @Transactional(readOnly = true)
    public FichierTelechargement preparerTelechargement(Long id) {
        Document document = documentRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document introuvable"));
        Resource ressource = stockageService.charger(document.getCheminStockage());
        return new FichierTelechargement(ressource, document.getNomFichier(),
                document.getTypeMime(), document.getTailleOctets());
    }

    private void verifierType(MultipartFile fichier, String extension) {
        byte[] signature = TYPES_AUTORISES.get(extension);
        if (signature == null) {
            throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Type de fichier refusé. Types acceptés : PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, JPG, PNG.");
        }
        try (InputStream in = fichier.getInputStream()) {
            byte[] debut = in.readNBytes(signature.length);
            if (!Arrays.equals(debut, signature)) {
                throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                        "Le contenu du fichier ne correspond pas à son extension.");
            }
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur lors de la lecture du fichier.");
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
                DateTimeFormatter.ISO_LOCAL_DATE_TIME.format(d.getDateDepot()),
                d.getAuteur().getId(), d.getAuteur().getNom());
    }
}