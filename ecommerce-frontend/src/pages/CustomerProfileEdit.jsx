// src/pages/CustomerProfileEdit.jsx
import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCamera,
  FiCheckCircle,
  FiMail,
  FiMapPin,
  FiPhone,
  FiSave,
  FiTrash2,
  FiUser,
  FiCalendar,
  FiShield,
} from 'react-icons/fi';
import { authService } from '../services/authService';
import { marketplaceService } from '../services/marketplaceService';
import { readImageFilesAsDataUrls } from '../utils/imageHelpers';
import './CustomerProfileEdit.css';

const REQUIRED_FIELDS = [
  { key: 'hoTen', label: 'Họ và tên' },
  { key: 'email', label: 'Email liên hệ' },
  { key: 'soDienThoai', label: 'Số điện thoại' },
  { key: 'gioiTinh', label: 'Giới tính' },
  { key: 'ngaySinh', label: 'Ngày sinh' },
  { key: 'diaChi', label: 'Địa chỉ mặc định' },
  { key: 'anhDaiDien', label: 'Ảnh đại diện' },
];

const formatDateInput = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (Array.isArray(val) && val.length >= 3) {
    const [y, m, d] = val;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return '';
};

const CustomerProfileEdit = () => {
  const navigate = useNavigate();
  const [sessionUser, setSessionUser] = useState(() => authService.getCurrentCustomer());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [formData, setFormData] = useState({
    hoTen: '',
    email: '',
    soDienThoai: '',
    gioiTinh: '',
    ngaySinh: '',
    diaChi: '',
    anhDaiDien: '',
  });

  useEffect(() => {
    const current = authService.getCurrentCustomer();
    if (!current?.taiKhoan) {
      navigate('/login');
      return;
    }
    setSessionUser(current);

    let mounted = true;
    const loadProfile = async () => {
      setLoading(true);
      try {
        const profile = await marketplaceService.getCustomerProfile(current.taiKhoan);
        if (!mounted) return;
        setFormData({
          hoTen: profile.hoTen || current.hoTen || '',
          email: profile.email || current.email || '',
          soDienThoai: profile.soDienThoai || '',
          gioiTinh: profile.gioiTinh || '',
          ngaySinh: formatDateInput(profile.ngaySinh),
          diaChi: profile.diaChi || '',
          anhDaiDien: profile.anhDaiDien || '',
        });
      } catch (err) {
        if (!mounted) return;
        setStatusMsg({
          type: 'error',
          text: err.message || 'Không thể tải đầy đủ thông tin hồ sơ từ máy chủ.',
        });
        setFormData((prev) => ({
          ...prev,
          hoTen: current.hoTen || '',
          email: current.email || '',
          soDienThoai: current.soDienThoai || '',
          diaChi: current.diaChi || '',
          gioiTinh: current.gioiTinh || '',
        }));
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      mounted = false;
    };
  }, [navigate]);

  const completion = useMemo(() => {
    const completed = REQUIRED_FIELDS.filter((f) => Boolean(String(formData[f.key] || '').trim()));
    const missing = REQUIRED_FIELDS.filter((f) => !String(formData[f.key] || '').trim());
    return {
      percent: Math.round((completed.length / REQUIRED_FIELDS.length) * 100),
      completedCount: completed.length,
      totalCount: REQUIRED_FIELDS.length,
      missing,
    };
  }, [formData]);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (statusMsg.text) setStatusMsg({ type: '', text: '' });
  };

  const handleAvatarUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const urls = await readImageFilesAsDataUrls(files, 480, 0.85);
      if (urls[0]) {
        handleFieldChange('anhDaiDien', urls[0]);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Không thể xử lý tệp ảnh đã chọn.' });
    }
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sessionUser?.id) return;

    if (!formData.hoTen.trim()) {
      setStatusMsg({ type: 'error', text: 'Vui lòng nhập Họ và tên!' });
      return;
    }
    if (!formData.email.trim()) {
      setStatusMsg({ type: 'error', text: 'Vui lòng nhập Email liên hệ!' });
      return;
    }
    if (formData.soDienThoai.trim() && !/^0\d{8,10}$/.test(formData.soDienThoai.trim())) {
      setStatusMsg({
        type: 'error',
        text: 'Số điện thoại không hợp lệ (bắt đầu bằng 0 và gồm 9–11 chữ số).',
      });
      return;
    }

    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const payload = {
        hoTen: formData.hoTen.trim(),
        email: formData.email.trim(),
        soDienThoai: formData.soDienThoai.trim(),
        gioiTinh: formData.gioiTinh || null,
        ngaySinh: formData.ngaySinh || null,
        diaChi: formData.diaChi.trim(),
        anhDaiDien: formData.anhDaiDien.trim(),
      };
      await marketplaceService.updateUserProfile(sessionUser.id, payload);

      const updatedUser = {
        ...sessionUser,
        hoTen: payload.hoTen,
        email: payload.email,
        soDienThoai: payload.soDienThoai,
        gioiTinh: payload.gioiTinh,
        ngaySinh: payload.ngaySinh,
        diaChi: payload.diaChi,
        anhDaiDien: payload.anhDaiDien,
      };
      localStorage.setItem('customer_user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('customer-auth-changed'));
      setSessionUser(updatedUser);

      setStatusMsg({
        type: 'success',
        text: 'Đã lưu hồ sơ cá nhân lên hệ thống thành công!',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.message || 'Lưu thông tin hồ sơ thất bại!',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!sessionUser) return null;

  return (
    <div className="profile-edit-page">
      <div className="profile-edit-shell">
        <div className="profile-edit-topbar">
          <Link to="/profile" className="btn-back-profile">
            <FiArrowLeft /> Quay lại Hồ Sơ Của Tôi
          </Link>
          <span className="profile-edit-breadcrumb">Tài khoản / Chỉnh sửa & Hoàn thiện hồ sơ</span>
        </div>

        <div className="profile-edit-grid">
          {/* Cột trái: Ảnh đại diện & Tiến độ hoàn thiện */}
          <aside className="profile-edit-sidecard">
            <div className="avatar-upload-box">
              <div className="avatar-preview-ring">
                {formData.anhDaiDien ? (
                  <img src={formData.anhDaiDien} alt={formData.hoTen || sessionUser.taiKhoan} />
                ) : (
                  <span>{(formData.hoTen || sessionUser.taiKhoan || 'K').charAt(0).toUpperCase()}</span>
                )}
              </div>
              <h3>{formData.hoTen || sessionUser.taiKhoan}</h3>
              <p className="side-account-handle">@{sessionUser.taiKhoan}</p>

              <div className="avatar-action-btns">
                <label className="btn-upload-avatar">
                  <FiCamera /> Tải ảnh đại diện
                  <input type="file" accept="image/*" hidden onChange={handleAvatarUpload} />
                </label>
                {formData.anhDaiDien && (
                  <button
                    type="button"
                    className="btn-remove-avatar"
                    onClick={() => handleFieldChange('anhDaiDien', '')}
                  >
                    <FiTrash2 /> Xóa ảnh
                  </button>
                )}
              </div>
              <small className="avatar-hint">
                Hỗ trợ PNG/JPG. Ảnh được tự động thu gọn kích thước trước khi lưu.
              </small>
            </div>

            <div className="completion-card">
              <div className="completion-head">
                <strong>Mức độ hoàn thiện hồ sơ</strong>
                <span className={completion.percent === 100 ? 'pct-complete' : 'pct-progress'}>
                  {completion.percent}%
                </span>
              </div>
              <div className="completion-bar">
                <div
                  className="completion-bar-fill"
                  style={{ width: `${completion.percent}%` }}
                />
              </div>
              <p className="completion-meta">
                Đã hoàn tất {completion.completedCount}/{completion.totalCount} mục thông tin
              </p>

              {completion.missing.length > 0 ? (
                <div className="missing-fields-box">
                  <span>Cần bổ sung để đạt 100%:</span>
                  <ul>
                    {completion.missing.map((item) => (
                      <li key={item.key}>• {item.label}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="complete-badge-box">
                  <FiCheckCircle /> Hồ sơ của bạn đã đầy đủ 100%!
                </div>
              )}
            </div>

            <div className="security-tip-box">
              <FiShield />
              <div>
                <strong>Bảo mật tài khoản</strong>
                <p>
                  Để đổi mật khẩu đăng nhập, vui lòng truy cập mục <em>Bảo mật & Mật khẩu</em> trong
                  trang Hồ Sơ Của Tôi.
                </p>
              </div>
            </div>
          </aside>

          {/* Cột phải: Biểu mẫu hoàn thiện thông tin */}
          <section className="profile-edit-maincard">
            <div className="edit-card-header">
              <h1>Chỉnh Sửa & Hoàn Thiện Hồ Sơ</h1>
              <p>
                Cập nhật đầy đủ thông tin giúp bảo vệ tài khoản, xác minh giao dịch ví CTUT Pay và giao
                hàng chính xác hơn.
              </p>
            </div>

            {statusMsg.text && (
              <div className={`edit-alert ${statusMsg.type === 'success' ? 'success' : 'error'}`}>
                {statusMsg.text}
              </div>
            )}

            {loading ? (
              <div className="edit-loading">Đang đồng bộ dữ liệu hồ sơ từ máy chủ...</div>
            ) : (
              <form className="edit-form-fields" onSubmit={handleSubmit}>
                <div className="edit-row-2col">
                  <div className="edit-field">
                    <label>
                      <FiUser /> Tên đăng nhập
                    </label>
                    <input type="text" value={sessionUser.taiKhoan} disabled className="readonly" />
                  </div>
                  <div className="edit-field">
                    <label>
                      <FiUser /> Họ và tên <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.hoTen}
                      onChange={(e) => handleFieldChange('hoTen', e.target.value)}
                      placeholder="Nhập họ tên đầy đủ"
                      required
                    />
                  </div>
                </div>

                <div className="edit-row-2col">
                  <div className="edit-field">
                    <label>
                      <FiMail /> Địa chỉ Email <span className="req">*</span>
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      placeholder="example@email.com"
                      required
                    />
                  </div>
                  <div className="edit-field">
                    <label>
                      <FiPhone /> Số điện thoại
                    </label>
                    <input
                      type="tel"
                      value={formData.soDienThoai}
                      onChange={(e) => handleFieldChange('soDienThoai', e.target.value)}
                      placeholder="VD: 0901234567"
                    />
                  </div>
                </div>

                <div className="edit-row-2col">
                  <div className="edit-field">
                    <label>
                      <FiCalendar /> Ngày sinh
                    </label>
                    <input
                      type="date"
                      value={formData.ngaySinh}
                      max={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => handleFieldChange('ngaySinh', e.target.value)}
                    />
                  </div>
                  <div className="edit-field">
                    <label>Giới tính</label>
                    <div className="edit-gender-group">
                      {['Nam', 'Nữ', 'Khác'].map((g) => (
                        <label
                          key={g}
                          className={`gender-chip ${formData.gioiTinh === g ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name="gioiTinh"
                            value={g}
                            checked={formData.gioiTinh === g}
                            onChange={(e) => handleFieldChange('gioiTinh', e.target.value)}
                          />
                          {g}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="edit-field">
                  <label>
                    <FiMapPin /> Địa chỉ liên hệ / Mặc định
                  </label>
                  <textarea
                    rows={3}
                    value={formData.diaChi}
                    onChange={(e) => handleFieldChange('diaChi', e.target.value)}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố..."
                  />
                </div>

                <div className="edit-field">
                  <label>Hoặc dán URL Ảnh đại diện (nếu không tải tệp từ máy)</label>
                  <input
                    type="url"
                    value={formData.anhDaiDien.startsWith('data:') ? '' : formData.anhDaiDien}
                    onChange={(e) => handleFieldChange('anhDaiDien', e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                  />
                </div>

                <div className="edit-form-actions">
                  <Link to="/profile" className="btn-cancel-edit">
                    Hủy & Quay lại
                  </Link>
                  <button type="submit" className="btn-submit-edit" disabled={saving}>
                    <FiSave /> {saving ? 'Đang lưu...' : 'Lưu Hoàn Thiện Hồ Sơ'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default CustomerProfileEdit;
