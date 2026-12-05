package com.ctut.wms.interactionservice.client;

import com.ctut.wms.interactionservice.security.CurrentUser;
import com.ctut.wms.interactionservice.security.ForbiddenException;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

@Component
@Slf4j
public class WmsStoreClient {

    private final RestTemplate restTemplate;
    private final String wmsUrl;

    public WmsStoreClient(@Qualifier("internalRestTemplate") RestTemplate restTemplate,
                          @Value("${services.wms-url:http://wms-core-service}") String wmsUrl) {
        this.restTemplate = restTemplate;
        this.wmsUrl = wmsUrl;
    }

    public StoreSummary getStore(Long cuaHangId) {
        if (cuaHangId == null) return null;
        try {
            return restTemplate.getForObject(wmsUrl + "/stores/{id}", StoreSummary.class, cuaHangId);
        } catch (RestClientException e) {
            log.warn("Không tra cứu được gian hàng #{}: {}", cuaHangId, e.getMessage());
            return null;
        }
    }

    public void requireStoreOwner(Long cuaHangId) {
        if (CurrentUser.isAdmin()) return;
        Long me = CurrentUser.id();
        StoreSummary store = getStore(cuaHangId);
        Long owner = store != null ? store.getQuanLyId() : null;
        if (!CurrentUser.isSeller() || me == null || owner == null || !owner.equals(me)) {
            throw new ForbiddenException("Từ chối truy cập: Bạn không phải chủ của gian hàng #" + cuaHangId + "!");
        }
    }

    @Data
    public static class StoreSummary {
        private Long id;
        private String tenKho;
        private Long quanLyId;
    }
}
