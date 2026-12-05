package com.ctut.wms.interactionservice.service;

import com.ctut.wms.interactionservice.client.WmsStoreClient;
import com.ctut.wms.interactionservice.dto.ChatMessageRequest;
import com.ctut.wms.interactionservice.entity.ChatMessage;
import com.ctut.wms.interactionservice.repository.ChatMessageRepository;
import com.ctut.wms.interactionservice.security.CurrentUser;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ChatMessageServiceTest {

    @Mock
    private ChatMessageRepository chatMessageRepository;

    @Mock
    private WmsStoreClient wmsStoreClient;

    @InjectMocks
    private ChatMessageService chatMessageService;

    @AfterEach
    void clearContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    private void mockUser(String account, String role, Long id) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader(CurrentUser.HEADER_ACCOUNT, account);
        req.addHeader(CurrentUser.HEADER_ROLE, role);
        req.addHeader(CurrentUser.HEADER_USER_ID, String.valueOf(id));
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req));
    }

    @Test
    @DisplayName("Lưu tin nhắn theo đúng tài khoản khách hàng và chỉ trả về hội thoại của tài khoản đó")
    void savesAndReadsMessagesScopedByCustomerAccount() {
        mockUser("khachA", "CUSTOMER", 10L);
        when(chatMessageRepository.save(any(ChatMessage.class))).thenAnswer(inv -> inv.getArgument(0));

        ChatMessageRequest req = new ChatMessageRequest();
        req.setCuaHangId(2L);
        req.setTenCuaHang("Gian Hàng Trương Hoàng Bảo");
        req.setTenNguoiGui("Khách A");
        req.setNoiDung("Shop còn hàng không ạ?");

        ChatMessage saved = chatMessageService.sendAsCustomer(req);

        assertThat(saved.getTaiKhoanKhach()).isEqualTo("khachA");
        assertThat(saved.getVaiTroNguoiGui()).isEqualTo("CUSTOMER");
        assertThat(saved.getCuaHangId()).isEqualTo(2L);

        when(chatMessageRepository.findByTaiKhoanKhachAndCuaHangIdOrderByNgayGuiAsc("khachA", 2L))
                .thenReturn(List.of(saved));

        List<ChatMessage> mine = chatMessageService.getMyMessages(2L);
        assertThat(mine).hasSize(1);
        verify(chatMessageRepository).findByTaiKhoanKhachAndCuaHangIdOrderByNgayGuiAsc("khachA", 2L);
    }

    @Test
    @DisplayName("Chủ cửa hàng phản hồi lưu đúng vai trò SELLER vào đúng hội thoại khách hàng")
    void sellerReplyStoresMessageInCustomerThread() {
        mockUser("baoth05", "STORE_OWNER", 5L);
        when(chatMessageRepository.save(any(ChatMessage.class))).thenAnswer(inv -> inv.getArgument(0));

        ChatMessageRequest req = new ChatMessageRequest();
        req.setTaiKhoanKhach("khachA");
        req.setTenKhachHang("Khách A");
        req.setTenCuaHang("Gian Hàng Trương Hoàng Bảo");
        req.setNoiDung("Dạ còn hàng sẵn bạn nhé!");

        ChatMessage reply = chatMessageService.replyFromStore(2L, req);

        verify(wmsStoreClient).requireStoreOwner(2L);
        assertThat(reply.getTaiKhoanKhach()).isEqualTo("khachA");
        assertThat(reply.getVaiTroNguoiGui()).isEqualTo("SELLER");
        assertThat(reply.getNguoiGuiTaiKhoan()).isEqualTo("baoth05");
    }
}
