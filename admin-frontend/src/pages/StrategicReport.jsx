import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiDownload, FiDollarSign, FiShoppingBag, FiUserPlus, 
  FiTrendingUp, FiCreditCard, FiCheckCircle, FiBarChart2, 
  FiPieChart, FiTarget, FiRefreshCw, FiAlertTriangle 
} from 'react-icons/fi';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { financeService } from '../services/financeService';
import './StrategicReport.css';

pdfMake.addVirtualFileSystem(pdfFonts);

const StrategicReport = () => {
  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [period, setPeriod] = useState('Tháng này');
  const navigate = useNavigate();

  const fetchReport = async () => {
    try {
      setIsLoading(true);
      const data = await financeService.getStrategicReport();
      setReportData(data);
    } catch (err) {
      console.warn("Lỗi tải báo cáo chiến lược:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const formatCurrency = (amount) => {
    if (!amount) return '0 ₫';
    return Number(amount).toLocaleString('vi-VN') + ' ₫';
  };

  const topProducts = reportData?.topProducts || [];
  const statusDist = reportData?.statusDistribution || {
    total: 0,
    successCount: 0,
    successPct: 0,
    pendingCount: 0,
    pendingPct: 0,
    cancelCount: 0,
    cancelPct: 0
  };

  const handleExportPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const now = new Date();
      const dateDisplay = now.toLocaleString('vi-VN');
      const fileDate = now.toISOString().slice(0, 10);

      const b2bRevText = reportData?.b2bRevenueFormatted ?? reportData?.totalRevenueFormatted ?? formatCurrency(reportData?.totalRevenue);
      const gmvText = reportData?.shopGmvFormatted ?? formatCurrency(reportData?.shopGmv);
      const totalValueText = reportData?.totalRevenueFormatted ?? formatCurrency(reportData?.totalRevenue);
      const adviceText = reportData?.strategicAdvice || 'Chưa có nhận xét bổ sung trong kỳ.';

      const topProductRows = [
        [
          { text: 'STT', style: 'tableHeader', alignment: 'center' },
          { text: 'Tên sản phẩm xuất kho', style: 'tableHeader' },
          { text: 'Số lượng xuất', style: 'tableHeader', alignment: 'center' },
          { text: 'Giá trị xuất kho', style: 'tableHeader', alignment: 'right' },
          { text: 'Tỷ trọng', style: 'tableHeader', alignment: 'right' },
        ],
        ...(topProducts.length > 0
          ? topProducts.map((p, idx) => [
              { text: String(idx + 1), alignment: 'center' },
              { text: p.name || 'Sản phẩm' },
              { text: `${p.orders ?? 0} sản phẩm`, alignment: 'center' },
              { text: p.rev || '0 ₫', alignment: 'right', bold: true },
              { text: `${p.percent ?? 0}%`, alignment: 'right' },
            ])
          : [[{ text: 'Chưa có dữ liệu sản phẩm xuất kho trong kỳ.', colSpan: 5, alignment: 'center', italics: true, color: '#64748b' }, {}, {}, {}, {}]]),
      ];

      const docDefinition = {
        pageSize: 'A4',
        pageMargins: [40, 42, 40, 42],
        defaultStyle: {
          font: 'Roboto',
          fontSize: 10,
          lineHeight: 1.35,
          color: '#1e293b',
        },
        content: [
          {
            columns: [
              {
                width: '*',
                stack: [
                  { text: 'HỆ THỐNG QUẢN TRỊ CTUT GEAR', bold: true, fontSize: 11, color: '#b31217' },
                  { text: 'Kho Tổng Trung Tâm & Sàn Thương Mại Điện Tử', fontSize: 9, color: '#64748b' },
                ],
              },
              {
                width: 'auto',
                alignment: 'right',
                stack: [
                  { text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', bold: true, fontSize: 9.5 },
                  { text: 'Độc lập - Tự do - Hạnh phúc', fontSize: 9, italics: true },
                ],
              },
            ],
            margin: [0, 0, 0, 14],
          },
          {
            canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: '#cbd5e1' }],
            margin: [0, 0, 0, 14],
          },
          {
            text: 'BÁO CÁO CHIẾN LƯỢC KINH DOANH & XUẤT KHO',
            fontSize: 15,
            bold: true,
            alignment: 'center',
            color: '#0f172a',
            margin: [0, 0, 0, 4],
          },
          {
            text: `Kỳ báo cáo: ${period}   •   Ngày xuất báo cáo: ${dateDisplay}`,
            fontSize: 9.5,
            alignment: 'center',
            color: '#475569',
            margin: [0, 0, 0, 18],
          },

          { text: 'I. TỔNG QUAN CHỈ TIÊU HOẠT ĐỘNG', style: 'sectionTitle' },
          {
            table: {
              headerRows: 1,
              widths: ['*', 110, 85, '*'],
              body: [
                [
                  { text: 'Chỉ tiêu thống kê', style: 'tableHeader' },
                  { text: 'Giá trị ghi nhận', style: 'tableHeader', alignment: 'right' },
                  { text: 'Biến động', style: 'tableHeader', alignment: 'center' },
                  { text: 'Diễn giải', style: 'tableHeader' },
                ],
                [
                  'Doanh thu Kho Tổng (Xuất cung ứng)',
                  { text: b2bRevText, alignment: 'right', bold: true, color: '#b31217' },
                  { text: reportData?.revenueGrowth ?? '0%', alignment: 'center' },
                  `${reportData?.b2bOrdersCount ?? 0} phiếu xuất kho đã hoàn thành`,
                ],
                [
                  'Tổng GMV các Gian hàng',
                  { text: gmvText, alignment: 'right', bold: true, color: '#0984e3' },
                  { text: reportData?.gmvGrowth ?? '0%', alignment: 'center' },
                  `${reportData?.retailOrdersCount ?? 0} đơn bán lẻ của gian hàng`,
                ],
                [
                  'Tổng số phiếu xuất & đơn hàng',
                  { text: `${reportData?.totalOrders ?? 0} phiếu`, alignment: 'right', bold: true },
                  { text: reportData?.orderGrowth ?? '0%', alignment: 'center' },
                  `${statusDist.successPct}% đạt trạng thái hoàn thành`,
                ],
                [
                  'Gian hàng đối tác hoạt động',
                  { text: `${reportData?.newCustomers ?? 0} shop`, alignment: 'right', bold: true },
                  { text: 'Đang hoạt động', alignment: 'center' },
                  'Gian hàng có phát sinh giao dịch nhập/bán',
                ],
              ],
            },
            layout: 'lightHorizontalLines',
            margin: [0, 0, 0, 16],
          },

          { text: 'II. TOP 5 SẢN PHẨM XUẤT KHO NHIỀU NHẤT', style: 'sectionTitle' },
          {
            table: {
              headerRows: 1,
              widths: [32, '*', 85, 95, 55],
              body: topProductRows,
            },
            layout: 'lightHorizontalLines',
            margin: [0, 0, 0, 6],
          },
          {
            text: `Tổng giá trị xuất kho ghi nhận: ${totalValueText}`,
            alignment: 'right',
            bold: true,
            fontSize: 10,
            margin: [0, 0, 0, 16],
          },

          { text: 'III. PHÂN BỔ TRẠNG THÁI PHIẾU XUẤT & ĐƠN HÀNG', style: 'sectionTitle' },
          {
            table: {
              headerRows: 1,
              widths: ['*', 100, 100],
              body: [
                [
                  { text: 'Trạng thái xử lý', style: 'tableHeader' },
                  { text: 'Số lượng', style: 'tableHeader', alignment: 'center' },
                  { text: 'Tỷ lệ (%)', style: 'tableHeader', alignment: 'right' },
                ],
                ['Hoàn thành', { text: `${statusDist.successCount} phiếu`, alignment: 'center' }, { text: `${statusDist.successPct}%`, alignment: 'right', bold: true }],
                ['Đang giao', { text: `${statusDist.pendingCount} phiếu`, alignment: 'center' }, { text: `${statusDist.pendingPct}%`, alignment: 'right' }],
                ['Đã hủy', { text: `${statusDist.cancelCount} phiếu`, alignment: 'center' }, { text: `${statusDist.cancelPct}%`, alignment: 'right', color: '#b31217' }],
                [{ text: 'Tổng cộng', bold: true }, { text: `${statusDist.total} phiếu`, alignment: 'center', bold: true }, { text: '100%', alignment: 'right', bold: true }],
              ],
            },
            layout: 'lightHorizontalLines',
            margin: [0, 0, 0, 16],
          },

          { text: 'IV. NHẬN XÉT & ĐỀ XUẤT VẬN HÀNH', style: 'sectionTitle' },
          {
            text: adviceText,
            margin: [0, 0, 0, 6],
          },
          {
            text:
              statusDist.cancelPct <= 10
                ? `• Tỷ lệ hủy phiếu/đơn hiện ở mức ${statusDist.cancelPct}% (nằm trong ngưỡng an toàn ≤ 10%).`
                : `• Lưu ý: Tỷ lệ hủy phiếu/đơn đang ở mức ${statusDist.cancelPct}% (> 10%), cần rà soát nguyên nhân hủy đơn và tồn kho.`,
            color: statusDist.cancelPct <= 10 ? '#059669' : '#b31217',
            margin: [0, 0, 0, 22],
          },

          {
            columns: [
              { width: '*', text: '' },
              {
                width: 190,
                alignment: 'center',
                stack: [
                  { text: `Ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`, italics: true, fontSize: 9.5 },
                  { text: 'NGƯỜI LẬP BÁO CÁO', bold: true, fontSize: 10, margin: [0, 4, 0, 32] },
                  { text: 'Quản trị viên hệ thống', fontSize: 9.5, color: '#475569' },
                ],
              },
            ],
          },
        ],
        styles: {
          sectionTitle: {
            fontSize: 11,
            bold: true,
            color: '#0f172a',
            margin: [0, 2, 0, 6],
          },
          tableHeader: {
            bold: true,
            fontSize: 9.5,
            color: '#334155',
            fillColor: '#f1f5f9',
          },
        },
      };

      pdfMake.createPdf(docDefinition).download(`bao-cao-chien-luoc-${fileDate}.pdf`);
    } catch (err) {
      console.error('Lỗi xuất file PDF:', err);
      alert('Không thể xuất file PDF. Vui lòng thử lại!');
    } finally {
      setIsExporting(false);
    }
  };

  const sPct = Number(statusDist.successPct || 0);
  const pPct = Number(statusDist.pendingPct || 0);
  const donutGradient =
    statusDist.total > 0
      ? `conic-gradient(#0984e3 0% ${sPct}%, #ff7675 ${sPct}% ${sPct + pPct}%, #b31217 ${sPct + pPct}% 100%)`
      : `conic-gradient(#e2e8f0 0% 100%)`;

  return (
    <div className="report-page-container">
      {/* 1. Header */}
      <div className="report-header">
        <div className="title-group">
          <h1>Báo Cáo Chiến Lược</h1>
          <p className="subtitle">Tổng hợp doanh thu, phiếu xuất kho và đơn hàng ({period}).</p>
        </div>
        <div className="report-header-actions">
          <button 
            className="btn-export" 
            style={{ backgroundColor: '#ffffff', color: '#334155', border: '1px solid #cbd5e1' }}
            onClick={fetchReport}
            disabled={isLoading}
          >
            <FiRefreshCw className={isLoading ? 'spin-icon' : ''} size={15} /> Làm mới
          </button>
          <select
            className="select-month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="Tháng này">Tháng này</option>
            <option value="Tháng trước">Tháng trước</option>
            <option value="Toàn bộ">Toàn bộ</option>
          </select>
          <button className="btn-export" onClick={handleExportPdf} disabled={isExporting || isLoading}>
            <FiDownload size={16} /> {isExporting ? 'Đang xuất PDF...' : 'Xuất PDF'}
          </button>
        </div>
      </div>

      {/* 2. Thẻ Thống Kê */}
      <div className="report-stats-grid">
        <div className="report-stat-card">
          <div className="report-stat-header">
            <span>Doanh thu Kho Tổng</span>
            <FiDollarSign size={16} color="#00b894"/>
          </div>
          <div className="report-stat-value red">
            {reportData?.b2bRevenueFormatted ?? reportData?.totalRevenueFormatted ?? formatCurrency(reportData?.totalRevenue)}
          </div>
          <div className="report-stat-trend trend-up">
            <FiTrendingUp size={14}/> {reportData?.revenueGrowth ?? '0%'} <span style={{color: '#636e72', fontWeight: 500}}>so với kỳ trước</span>
          </div>
          <div className="report-stat-footer">
            <FiCreditCard size={14}/> {reportData?.b2bOrdersCount ?? 0} phiếu xuất cung ứng
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-header">
            <span>Tổng GMV Gian Hàng</span>
            <FiShoppingBag size={16} color="#0984e3"/>
          </div>
          <div className="report-stat-value dark" style={{ color: '#0984e3' }}>
            {reportData?.shopGmvFormatted ?? formatCurrency(reportData?.shopGmv)}
          </div>
          <div className="report-stat-trend trend-up">
            <FiTrendingUp size={14}/> {reportData?.gmvGrowth ?? '0%'} <span style={{color: '#636e72', fontWeight: 500}}>so với kỳ trước</span>
          </div>
          <div className="report-stat-footer">
            <FiCheckCircle size={14}/> {reportData?.retailOrdersCount ?? 0} đơn bán lẻ của shop
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-header">
            <span>Tổng phiếu xuất &amp; đơn hàng</span>
            <FiShoppingBag size={16} color="#d63031"/>
          </div>
          <div className="report-stat-value dark">
            {reportData?.totalOrders ?? 0} <span style={{fontSize: '18px'}}>phiếu</span>
          </div>
          <div className="report-stat-trend trend-up">
            <FiTrendingUp size={14}/> {reportData?.orderGrowth ?? '0%'} <span style={{color: '#636e72', fontWeight: 500}}>so với kỳ trước</span>
          </div>
          <div className="report-stat-footer">
            <FiCheckCircle size={14}/> {statusDist.successPct}% hoàn thành
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-header">
            <span>Gian hàng đối tác</span>
            <FiUserPlus size={16} color="#0984e3"/>
          </div>
          <div className="report-stat-value dark">
            {reportData?.newCustomers ?? 0} <span style={{fontSize: '18px'}}>shop</span>
          </div>
          <div className="report-stat-trend">
            <span className="trend-badge"><FiUserPlus size={12}/> Đang hoạt động</span>
          </div>
          <div className="report-stat-footer">
            <FiPieChart size={14} color="#d63031"/> Gian hàng phát sinh giao dịch
          </div>
        </div>
      </div>

      {/* 3. Lưới Biểu Đồ */}
      <div className="charts-grid">
        {/* Cột Trái: Top 5 */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Top 5 Sản Phẩm Xuất Kho Nhiều Nhất</div>
              <div className="chart-sub">Theo số lượng và giá trị xuất kho cung ứng</div>
            </div>
            <FiBarChart2 size={20} color="#888"/>
          </div>

          <div className="top-products-list">
            {topProducts.length === 0 ? (
              <p style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>Chưa có dữ liệu sản phẩm xuất kho.</p>
            ) : (
              topProducts.map((product) => (
                <div className="product-item" key={product.id}>
                  <div className="product-info-row">
                    <div className="product-name-col">
                      <div className={`rank-badge ${product.rankClass}`}>{product.id}</div>
                      <div className="product-name">{product.name}</div>
                    </div>
                    <div className="product-stats-col">
                      <div className="product-revenue">{product.rev}</div>
                      <div className="product-orders">{product.orders} sản phẩm</div>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div className={`progress-fill ${product.rankClass}-fill`} style={{ width: `${product.percent}%` }}></div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="top-products-footer">
            <span style={{fontSize: '13px', color: '#636e72'}}>
              Tổng giá trị xuất kho: <strong style={{color: '#2d3436'}}>{reportData?.totalRevenueFormatted ?? '0 đ'}</strong>
            </span>
            <span
              style={{fontSize: '13px', color: '#d63031', fontWeight: 600, cursor: 'pointer'}}
              onClick={() => navigate('/finance')}
            >
              Xem tài chính →
            </span>
          </div>
        </div>

        {/* Cột Phải: Biểu đồ Donut Phân Bổ Trạng Thái */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Tỷ Lệ Trạng Thái Phiếu Xuất &amp; Đơn Hàng</div>
              <div className="chart-sub">Tổng {statusDist.total} phiếu xuất &amp; đơn hàng</div>
            </div>
            <FiPieChart size={20} color="#888"/>
          </div>

          <div className="donut-chart-container">
            <div className="donut-wrapper" style={{ background: donutGradient }}>
              <div className="donut-inner">
                <span className="donut-inner-val">{statusDist.total}</span>
                <span className="donut-inner-label">PHIẾU / ĐƠN</span>
              </div>
            </div>

            <div className="chart-legend">
              <div className="legend-item">
                <div className="legend-label"><span className="legend-dot dot-blue"></span> Hoàn thành</div>
                <div className="legend-stats"><span>{statusDist.successCount} phiếu</span> <span className="legend-pct" style={{color: '#0984e3'}}>{statusDist.successPct}%</span></div>
              </div>
              <hr style={{border: 'none', borderTop: '1px solid #f1f2f6', width: '100%', margin: '4px 0'}}/>
              <div className="legend-item">
                <div className="legend-label"><span className="legend-dot dot-pink"></span> Đang giao</div>
                <div className="legend-stats"><span>{statusDist.pendingCount} phiếu</span> <span className="legend-pct" style={{color: '#d63031', background: '#fff0f0'}}>{statusDist.pendingPct}%</span></div>
              </div>
              <hr style={{border: 'none', borderTop: '1px solid #f1f2f6', width: '100%', margin: '4px 0'}}/>
              <div className="legend-item">
                <div className="legend-label"><span className="legend-dot dot-red"></span> Đã hủy</div>
                <div className="legend-stats"><span>{statusDist.cancelCount} phiếu</span> <span className="legend-pct" style={{color: '#b31217', background: '#ffebeb'}}>{statusDist.cancelPct}%</span></div>
              </div>
            </div>

            <div
              style={{
                marginTop: '24px',
                fontSize: '12px',
                color: statusDist.cancelPct <= 10 ? '#0984e3' : '#d97706',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 500,
              }}
            >
              {statusDist.cancelPct <= 10 ? (
                <>
                  <FiCheckCircle size={14} /> Tỷ lệ hủy ở mức an toàn (&le; 10%)
                </>
              ) : (
                <>
                  <FiAlertTriangle size={14} /> Tỷ lệ hủy hiện ở mức {statusDist.cancelPct}%, cần kiểm tra lại
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Đánh Giá Chiến Lược */}
      <div className="strategy-banner">
        <div className="strategy-content">
          <div className="strategy-icon"><FiTarget size={20} /></div>
          <div className="strategy-text">
            <h4>Nhận xét tổng quan</h4>
            <p>{reportData?.strategicAdvice || 'Chưa có dữ liệu để đánh giá.'}</p>
          </div>
        </div>
        <button className="btn-outline-red" onClick={() => navigate('/supply-contracts')}>
          Xem hợp đồng
        </button>
      </div>
    </div>
  );
};

export default StrategicReport;
