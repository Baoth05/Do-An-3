package com.ctut.wms.paymentservice.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

/**
 * Client gọi nội bộ sang identity-service để tra cứu tài khoản người nhận khi chuyển tiền ví.
 */
@Component
@Slf4j
public class IdentityClient {

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class UserSummary {
        private Long id;
        private String taiKhoan;
        private String email;
        private String hoTen;
        private String vaiTro;
        private Boolean trangThai;
    }

    private final RestTemplate restTemplate;
    private final String identityUrl;

    public IdentityClient(@Qualifier("internalRestTemplate") RestTemplate restTemplate,
                          @Value("${services.identity-url:http://identity-service}") String identityUrl) {
        this.restTemplate = restTemplate;
        this.identityUrl = identityUrl;
    }

    public UserSummary findByAccount(String taiKhoan) {
        if (taiKhoan == null || taiKhoan.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập tên tài khoản người nhận!");
        }
        try {
            UserSummary user = restTemplate.getForObject(
                    identityUrl + "/auth/profile/{taiKhoan}",
                    UserSummary.class,
                    taiKhoan.trim()
            );
            if (user == null || user.getId() == null) {
                throw new IllegalArgumentException("Không tìm thấy tài khoản [" + taiKhoan + "]!");
            }
            return user;
        } catch (HttpClientErrorException.NotFound e) {
            throw new IllegalArgumentException("Tài khoản người nhận [" + taiKhoan + "] không tồn tại!");
        } catch (HttpClientErrorException.BadRequest e) {
            throw new IllegalArgumentException("Tài khoản người nhận [" + taiKhoan + "] không tồn tại!");
        } catch (RestClientException e) {
            log.error("Không kết nối được identity-service: {}", e.getMessage());
            throw new RuntimeException("Không thể xác minh tài khoản người nhận lúc này, vui lòng thử lại sau!");
        }
    }
}
