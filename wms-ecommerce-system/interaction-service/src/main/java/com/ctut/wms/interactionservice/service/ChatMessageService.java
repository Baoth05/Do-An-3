package com.ctut.wms.interactionservice.service;

import com.ctut.wms.interactionservice.client.WmsStoreClient;
import com.ctut.wms.interactionservice.dto.ChatMessageRequest;
import com.ctut.wms.interactionservice.entity.ChatMessage;
import com.ctut.wms.interactionservice.repository.ChatMessageRepository;
import com.ctut.wms.interactionservice.security.CurrentUser;
import com.ctut.wms.interactionservice.security.ForbiddenException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ChatMessageService {

    private final ChatMessageRepository chatMessageRepository;
    private final WmsStoreClient wmsStoreClient;

    /** Lấy lịch sử tin nhắn của chính tài khoản khách hàng đang đăng nhập. */
    @Transactional(readOnly = true)
    public List<ChatMessage> getMyMessages(Long cuaHangId) {
        CurrentUser.requireAuthenticated();
        String account = CurrentUser.account();
        if (account == null || account.isBlank()) {
            throw new ForbiddenException("Không xác định được tài khoản đang đăng nhập!");
        }
        if (cuaHangId != null) {
            return chatMessageRepository.findByTaiKhoanKhachAndCuaHangIdOrderByNgayGuiAsc(account, cuaHangId);
        }
        return chatMessageRepository.findByTaiKhoanKhachOrderByNgayGuiAsc(account);
    }

    /** Khách hàng gửi tin nhắn tới Chủ cửa hàng; lưu riêng theo tài khoản người gửi. */
    @Transactional
    public ChatMessage sendAsCustomer(ChatMessageRequest req) {
        CurrentUser.requireAuthenticated();
        String account = CurrentUser.account();
        if (account == null || account.isBlank()) {
            throw new ForbiddenException("Vui lòng đăng nhập để nhắn tin với chủ cửa hàng!");
        }
        if (req == null || req.getCuaHangId() == null) {
            throw new RuntimeException("Lỗi: Vui lòng chọn cửa hàng muốn nhắn tin!");
        }
        String content = req.getNoiDung() != null ? req.getNoiDung().trim() : "";
        if (content.isEmpty()) {
            throw new RuntimeException("Lỗi: Nội dung tin nhắn không được để trống!");
        }

        String storeName = req.getTenCuaHang();
        if (storeName == null || storeName.isBlank()) {
            WmsStoreClient.StoreSummary s = wmsStoreClient.getStore(req.getCuaHangId());
            storeName = (s != null && s.getTenKho() != null) ? s.getTenKho() : ("Gian hàng #" + req.getCuaHangId());
        }

        String displayName = (req.getTenNguoiGui() != null && !req.getTenNguoiGui().isBlank())
                ? req.getTenNguoiGui().trim()
                : account;

        ChatMessage msg = new ChatMessage();
        msg.setCuaHangId(req.getCuaHangId());
        msg.setTenCuaHang(storeName);
        msg.setTaiKhoanKhach(account);
        msg.setTenKhachHang(displayName);
        msg.setNguoiGuiTaiKhoan(account);
        msg.setTenNguoiGui(displayName);
        msg.setVaiTroNguoiGui("CUSTOMER");
        msg.setNoiDung(content);
        msg.setNgayGui(LocalDateTime.now());
        return chatMessageRepository.save(msg);
    }

    /** Chủ cửa hàng xem toàn bộ hội thoại của khách hàng với gian hàng mình. */
    @Transactional(readOnly = true)
    public List<ChatMessage> getStoreMessages(Long cuaHangId) {
        CurrentUser.requireAuthenticated();
        wmsStoreClient.requireStoreOwner(cuaHangId);
        return chatMessageRepository.findByCuaHangIdOrderByNgayGuiAsc(cuaHangId);
    }

    /** Chủ cửa hàng phản hồi tin nhắn của một khách hàng cụ thể. */
    @Transactional
    public ChatMessage replyFromStore(Long cuaHangId, ChatMessageRequest req) {
        CurrentUser.requireAuthenticated();
        wmsStoreClient.requireStoreOwner(cuaHangId);

        if (req == null || req.getTaiKhoanKhach() == null || req.getTaiKhoanKhach().isBlank()) {
            throw new RuntimeException("Lỗi: Thiếu tài khoản khách hàng cần phản hồi!");
        }
        String content = req.getNoiDung() != null ? req.getNoiDung().trim() : "";
        if (content.isEmpty()) {
            throw new RuntimeException("Lỗi: Nội dung phản hồi không được để trống!");
        }

        String storeName = req.getTenCuaHang();
        if (storeName == null || storeName.isBlank()) {
            WmsStoreClient.StoreSummary s = wmsStoreClient.getStore(cuaHangId);
            storeName = (s != null && s.getTenKho() != null) ? s.getTenKho() : ("Gian hàng #" + cuaHangId);
        }

        String sellerAccount = CurrentUser.account() != null ? CurrentUser.account() : "seller";
        String sellerName = (req.getTenNguoiGui() != null && !req.getTenNguoiGui().isBlank())
                ? req.getTenNguoiGui().trim()
                : storeName;

        ChatMessage msg = new ChatMessage();
        msg.setCuaHangId(cuaHangId);
        msg.setTenCuaHang(storeName);
        msg.setTaiKhoanKhach(req.getTaiKhoanKhach().trim());
        msg.setTenKhachHang(req.getTenKhachHang() != null && !req.getTenKhachHang().isBlank()
                ? req.getTenKhachHang().trim()
                : req.getTaiKhoanKhach().trim());
        msg.setNguoiGuiTaiKhoan(sellerAccount);
        msg.setTenNguoiGui(sellerName);
        msg.setVaiTroNguoiGui("SELLER");
        msg.setNoiDung(content);
        msg.setNgayGui(LocalDateTime.now());
        return chatMessageRepository.save(msg);
    }
}
