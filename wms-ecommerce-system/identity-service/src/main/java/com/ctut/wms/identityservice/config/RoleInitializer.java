/**
 * ==============================================================================
 * Cấu Hình (Configuration): RoleInitializer
 * Phân hệ: Identity Service (Quản lý định danh & Phân quyền RBAC - Port 8084)
 * Mô tả: Khởi tạo các vai trò chuẩn và tài khoản mặc định phục vụ vận hành & kiểm thử
 * ==============================================================================
 */
package com.ctut.wms.identityservice.config;

import com.ctut.wms.identityservice.entity.Role;
import com.ctut.wms.identityservice.entity.User;
import com.ctut.wms.identityservice.entity.UserInfo;
import com.ctut.wms.identityservice.repository.RoleRepository;
import com.ctut.wms.identityservice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class RoleInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    // Mật khẩu tài khoản khởi tạo đọc từ cấu hình (đặt biến môi trường khi triển khai thật)
    @Value("${app.seed.admin-password:admin}")
    private String adminPassword;

    @Value("${app.seed.demo-password:123456}")
    private String demoPassword;

    // Mặc định KHÔNG tạo tài khoản demo; bật SEED_DEMO_USERS=true khi cần dữ liệu mẫu
    @Value("${app.seed.demo-users:false}")
    private boolean seedDemoUsers;

    @Override
    public void run(String... args) {
        // 1. Khởi tạo các vai trò chuẩn theo kiến trúc B2B2C Sàn Tập Trung & Kho 2 Tầng
        initRoleIfNotExists("ADMIN", "Quản trị viên");
        initRoleIfNotExists("STORE_OWNER", "Chủ cửa hàng");
        initRoleIfNotExists("WAREHOUSE_MANAGER", "Thủ kho trung tâm");
        initRoleIfNotExists("WAREHOUSE_STAFF", "Nhân viên kho vận");
        initRoleIfNotExists("CUSTOMER", "Khách hàng");
        initRoleIfNotExists("THUKHO", "Thủ kho");
        initRoleIfNotExists("NVKHO", "Nhân viên kho");
        initRoleIfNotExists("SHIPPER", "Đơn vị vận chuyển");

        // 2. Chỉ tạo tài khoản "admin" khởi tạo khi hệ thống CHƯA có quản trị viên nào
        //    (tránh tự sinh lại admin/admin sau khi đã làm sạch dữ liệu và tạo admin riêng)
        boolean hasAdmin = userRepository.findAll().stream().anyMatch(u -> "ADMIN".equalsIgnoreCase(u.getVaiTro()));
        if (!hasAdmin) {
            initUserIfNotExists("admin", adminPassword, "ADMIN", "Quản Trị Viên Hệ Thống", "admin@ctutgear.vn");
            log.warn("-> Hệ thống chưa có quản trị viên: đã tạo tài khoản 'admin' khởi tạo. Hãy đổi mật khẩu ngay!");
        }
        if (seedDemoUsers) {
            initUserIfNotExists("thukho", demoPassword, "WAREHOUSE_MANAGER", "Thủ Kho Tổng Trung Tâm", "thukho@ctutgear.vn");
            initUserIfNotExists("nvkho", demoPassword, "WAREHOUSE_STAFF", "Nhân Viên Kho Vận", "nvkho@ctutgear.vn");
            initUserIfNotExists("shipper", demoPassword, "SHIPPER", "Đối Tác Vận Chuyển CTUT", "shipper@ctutgear.vn");
            initUserIfNotExists("baomap05", demoPassword, "CUSTOMER", "Trương Hoàng Bảo", "baomap05@ctutgear.vn");
            initUserIfNotExists("hungbakkka", demoPassword, "CUSTOMER", "Hùng Bakkka", "hungbakkka@ctutgear.vn");
            initUserIfNotExists("seller_minhquan", demoPassword, "STORE_OWNER", "Trần Minh Quân (Chủ Shop)", "seller_minhquan@ctutgear.vn");
            initUserIfNotExists("shop_apple", demoPassword, "STORE_OWNER", "Apple Authorized Store", "shop_apple@ctutgear.vn");
            initUserIfNotExists("khachhang", demoPassword, "CUSTOMER", "Khách Hàng Mẫu", "khachhang@ctutgear.vn");
        }

        // 3. Tự động duyệt các tài khoản đang kẹt phê duyệt.
        //    KHÔNG mở khóa tài khoản đã bị Admin khóa (chỉ gán mặc định khi trangThai còn null).
        try {
            userRepository.findAll().forEach(u -> {
                boolean changed = false;
                if (!Boolean.TRUE.equals(u.getIsApproved())) {
                    u.setIsApproved(true);
                    changed = true;
                }
                if (u.getTrangThai() == null) {
                    u.setTrangThai(true);
                    changed = true;
                }
                if (changed) {
                    userRepository.save(u);
                    log.info("-> Đã kích hoạt tài khoản: {}", u.getTaiKhoan());
                }
            });
        } catch (Exception e) {
            log.warn("Không thể cập nhật trạng thái user: {}", e.getMessage());
        }
    }

    private void initRoleIfNotExists(String maVaiTro, String tenVaiTro) {
        if (!roleRepository.existsByMaVaiTro(maVaiTro)) {
            Role role = new Role();
            role.setMaVaiTro(maVaiTro);
            role.setTenVaiTro(tenVaiTro);
            roleRepository.save(role);
            log.info("-> Đã khởi tạo vai trò: {} ({})", maVaiTro, tenVaiTro);
        }
    }

    private void initUserIfNotExists(String taiKhoan, String matKhau, String maVaiTro, String hoTen, String email) {
        try {
            if (!userRepository.existsByTaiKhoan(taiKhoan)) {
                User user = new User();
                user.setTaiKhoan(taiKhoan);
                user.setMatKhau(passwordEncoder.encode(matKhau));
                user.setEmail(email);
                user.setVaiTro(maVaiTro);
                user.setTrangThai(true);
                user.setIsApproved(true);
                user.setNgayTao(LocalDateTime.now());
                user.setNgayCapNhat(LocalDateTime.now());

                roleRepository.findByMaVaiTro(maVaiTro).ifPresent(role -> user.getRoles().add(role));

                UserInfo info = new UserInfo();
                info.setUser(user);
                info.setHoTen(hoTen);
                info.setSoDienThoai("0901234567");
                info.setDiaChi("Cần Thơ, Việt Nam");
                info.setNgayCapNhat(LocalDateTime.now());
                user.setUserInfo(info);

                userRepository.save(user);
                log.info("-> Đã khởi tạo tài khoản mặc định: {} | Vai trò: {}", taiKhoan, maVaiTro);
            }
        } catch (Exception e) {
            log.warn("Không thể khởi tạo user {}: {}", taiKhoan, e.getMessage());
        }
    }
}
