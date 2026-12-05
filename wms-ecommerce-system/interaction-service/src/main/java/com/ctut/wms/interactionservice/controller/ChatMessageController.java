package com.ctut.wms.interactionservice.controller;

import com.ctut.wms.interactionservice.dto.ChatMessageRequest;
import com.ctut.wms.interactionservice.security.ForbiddenException;
import com.ctut.wms.interactionservice.service.ChatMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/interactions/chat")
@RequiredArgsConstructor
public class ChatMessageController {

    private final ChatMessageService chatMessageService;

    @GetMapping("/my-messages")
    public ResponseEntity<?> getMyMessages(@RequestParam(required = false) Long cuaHangId) {
        try {
            return ResponseEntity.ok(chatMessageService.getMyMessages(cuaHangId));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/send")
    public ResponseEntity<?> sendAsCustomer(@RequestBody ChatMessageRequest request) {
        try {
            return ResponseEntity.ok(chatMessageService.sendAsCustomer(request));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/store/{cuaHangId}")
    public ResponseEntity<?> getStoreMessages(@PathVariable Long cuaHangId) {
        try {
            return ResponseEntity.ok(chatMessageService.getStoreMessages(cuaHangId));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/store/{cuaHangId}/reply")
    public ResponseEntity<?> replyFromStore(@PathVariable Long cuaHangId, @RequestBody ChatMessageRequest request) {
        try {
            return ResponseEntity.ok(chatMessageService.replyFromStore(cuaHangId, request));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
