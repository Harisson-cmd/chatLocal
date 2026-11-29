package com.chatlocal.chatlocal.dto;

import java.util.List;

public record PageDocuments(int page, int size, long total, List<DocumentReponse> documents) {
}