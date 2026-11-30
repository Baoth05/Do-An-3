package com.ctut.wms.paymentservice.controller;

import com.ctut.wms.paymentservice.dto.WalletDtos.*;
import com.ctut.wms.paymentservice.security.ForbiddenException;
import com.ctut.wms.paymentservice.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/payments/wallet")
@RequiredArgsConstructor
public class WalletController {

    private final WalletService walletService;

    @GetMapping
    public ResponseEntity<?> getMyWallet() {
        try {
            return ResponseEntity.ok(walletService.getMyWallet());
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/topup")
    public ResponseEntity<?> createTopUp(@RequestBody TopUpRequest request) {
        try {
            return ResponseEntity.ok(walletService.createTopUp(request));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/topup/{maGiaoDich}")
    public ResponseEntity<?> getTopUpStatus(@PathVariable String maGiaoDich) {
        try {
            return ResponseEntity.ok(walletService.getTopUpStatus(maGiaoDich));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/recipient")
    public ResponseEntity<?> previewRecipient(@RequestParam String taiKhoan) {
        try {
            return ResponseEntity.ok(walletService.previewRecipient(taiKhoan));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/transfer")
    public ResponseEntity<?> transfer(@RequestBody TransferRequest request) {
        try {
            return ResponseEntity.ok(walletService.transfer(request));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/pay-order")
    public ResponseEntity<?> payOrder(@RequestBody WalletPayRequest request) {
        try {
            return ResponseEntity.ok(walletService.payOrderWithWallet(request));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/topups")
    public ResponseEntity<?> getAllTopUpsForAdmin() {
        try {
            return ResponseEntity.ok(walletService.getTopUpsForAdmin());
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/topup/{id}/confirm")
    public ResponseEntity<?> confirmTopUp(@PathVariable Long id, @RequestBody(required = false) AdminDecisionRequest body) {
        try {
            return ResponseEntity.ok(walletService.confirmTopUp(id, body != null ? body.getGhiChu() : null));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/topup/{id}/reject")
    public ResponseEntity<?> rejectTopUp(@PathVariable Long id, @RequestBody(required = false) AdminDecisionRequest body) {
        try {
            return ResponseEntity.ok(walletService.rejectTopUp(id, body != null ? body.getGhiChu() : null));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
