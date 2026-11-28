package com.chatlocal.chatlocal.dto;

import java.util.List;

public record PageMessagesDto(int page, int size, long total, List<MessageDto> messages) {
}
