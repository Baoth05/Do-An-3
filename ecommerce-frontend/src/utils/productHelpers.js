/**
 * Trích xuất tên hãng sản xuất (thương hiệu) từ dữ liệu sản phẩm.
 */
const PRIMARY_BRANDS = [
  { pattern: /(?:^|[\s(/,\-])asus(?:$|[\s)/,\-])/i, label: 'ASUS' },
  { pattern: /(?:^|[\s(/,\-])msi(?:$|[\s)/,\-])/i, label: 'MSI' },
  { pattern: /(?:^|[\s(/,\-])lenovo(?:$|[\s)/,\-])/i, label: 'LENOVO' },
  { pattern: /(?:^|[\s(/,\-])acer(?:$|[\s)/,\-])/i, label: 'ACER' },
  { pattern: /(?:^|[\s(/,\-])dell(?:$|[\s)/,\-])/i, label: 'DELL' },
  { pattern: /(?:^|[\s(/,\-])hp(?:$|[\s)/,\-])/i, label: 'HP' },
  { pattern: /(?:^|[\s(/,\-])(apple|macbook|iphone|ipad|imac)(?:$|[\s)/,\-])/i, label: 'APPLE' },
  { pattern: /(?:^|[\s(/,\-])(gigabyte|aorus)(?:$|[\s)/,\-])/i, label: 'GIGABYTE' },
  { pattern: /(?:^|[\s(/,\-])asrock(?:$|[\s)/,\-])/i, label: 'ASROCK' },
  { pattern: /(?:^|[\s(/,\-])samsung(?:$|[\s)/,\-])/i, label: 'SAMSUNG' },
  { pattern: /(?:^|[\s(/,\-])lg(?:$|[\s)/,\-])/i, label: 'LG' },
  { pattern: /(?:^|[\s(/,\-])sony(?:$|[\s)/,\-])/i, label: 'SONY' },
  { pattern: /(?:^|[\s(/,\-])logitech(?:$|[\s)/,\-])/i, label: 'LOGITECH' },
  { pattern: /(?:^|[\s(/,\-])razer(?:$|[\s)/,\-])/i, label: 'RAZER' },
  { pattern: /(?:^|[\s(/,\-])corsair(?:$|[\s)/,\-])/i, label: 'CORSAIR' },
  { pattern: /(?:^|[\s(/,\-])steelseries(?:$|[\s)/,\-])/i, label: 'STEELSERIES' },
  { pattern: /(?:^|[\s(/,\-])hyperx(?:$|[\s)/,\-])/i, label: 'HYPERX' },
  { pattern: /(?:^|[\s(/,\-])kingston(?:$|[\s)/,\-])/i, label: 'KINGSTON' },
  { pattern: /(?:^|[\s(/,\-])keychron(?:$|[\s)/,\-])/i, label: 'KEYCHRON' },
  { pattern: /(?:^|[\s(/,\-])akko(?:$|[\s)/,\-])/i, label: 'AKKO' },
  { pattern: /(?:^|[\s(/,\-])dareu(?:$|[\s)/,\-])/i, label: 'DAREU' },
  { pattern: /(?:^|[\s(/,\-])rapoo(?:$|[\s)/,\-])/i, label: 'RAPOO' },
  { pattern: /(?:^|[\s(/,\-])(e-dra|edra)(?:$|[\s)/,\-])/i, label: 'E-DRA' },
  { pattern: /(?:^|[\s(/,\-])fuhlen(?:$|[\s)/,\-])/i, label: 'FUHLEN' },
  { pattern: /(?:^|[\s(/,\-])newmen(?:$|[\s)/,\-])/i, label: 'NEWMEN' },
  { pattern: /(?:^|[\s(/,\-])(cooler\s*master)(?:$|[\s)/,\-])/i, label: 'COOLER MASTER' },
  { pattern: /(?:^|[\s(/,\-])nzxt(?:$|[\s)/,\-])/i, label: 'NZXT' },
  { pattern: /(?:^|[\s(/,\-])deepcool(?:$|[\s)/,\-])/i, label: 'DEEPCOOL' },
  { pattern: /(?:^|[\s(/,\-])thermalright(?:$|[\s)/,\-])/i, label: 'THERMALRIGHT' },
  { pattern: /(?:^|[\s(/,\-])noctua(?:$|[\s)/,\-])/i, label: 'NOCTUA' },
  { pattern: /(?:^|[\s(/,\-])seasonic(?:$|[\s)/,\-])/i, label: 'SEASONIC' },
  { pattern: /(?:^|[\s(/,\-])viewsonic(?:$|[\s)/,\-])/i, label: 'VIEWSONIC' },
  { pattern: /(?:^|[\s(/,\-])aoc(?:$|[\s)/,\-])/i, label: 'AOC' },
  { pattern: /(?:^|[\s(/,\-])benq(?:$|[\s)/,\-])/i, label: 'BENQ' },
  { pattern: /(?:^|[\s(/,\-])philips(?:$|[\s)/,\-])/i, label: 'PHILIPS' },
  { pattern: /(?:^|[\s(/,\-])zotac(?:$|[\s)/,\-])/i, label: 'ZOTAC' },
  { pattern: /(?:^|[\s(/,\-])colorful(?:$|[\s)/,\-])/i, label: 'COLORFUL' },
  { pattern: /(?:^|[\s(/,\-])galax(?:$|[\s)/,\-])/i, label: 'GALAX' },
  { pattern: /(?:^|[\s(/,\-])sapphire(?:$|[\s)/,\-])/i, label: 'SAPPHIRE' },
  { pattern: /(?:^|[\s(/,\-])inno3d(?:$|[\s)/,\-])/i, label: 'INNO3D' },
  { pattern: /(?:^|[\s(/,\-])pny(?:$|[\s)/,\-])/i, label: 'PNY' },
  { pattern: /(?:^|[\s(/,\-])powercolor(?:$|[\s)/,\-])/i, label: 'POWERCOLOR' },
  { pattern: /(?:^|[\s(/,\-])xfx(?:$|[\s)/,\-])/i, label: 'XFX' },
  { pattern: /(?:^|[\s(/,\-])(western\s*digital|wd)(?:$|[\s)/,\-])/i, label: 'WD' },
  { pattern: /(?:^|[\s(/,\-])seagate(?:$|[\s)/,\-])/i, label: 'SEAGATE' },
  { pattern: /(?:^|[\s(/,\-])crucial(?:$|[\s)/,\-])/i, label: 'CRUCIAL' },
  { pattern: /(?:^|[\s(/,\-])lexar(?:$|[\s)/,\-])/i, label: 'LEXAR' },
  { pattern: /(?:^|[\s(/,\-])sandisk(?:$|[\s)/,\-])/i, label: 'SANDISK' },
  { pattern: /(?:^|[\s(/,\-])toshiba(?:$|[\s)/,\-])/i, label: 'TOSHIBA' },
  { pattern: /(?:^|[\s(/,\-])(tp-link|tplink)(?:$|[\s)/,\-])/i, label: 'TP-LINK' },
  { pattern: /(?:^|[\s(/,\-])tenda(?:$|[\s)/,\-])/i, label: 'TENDA' },
  { pattern: /(?:^|[\s(/,\-])(xiaomi|redmi)(?:$|[\s)/,\-])/i, label: 'XIAOMI' },
  { pattern: /(?:^|[\s(/,\-])huawei(?:$|[\s)/,\-])/i, label: 'HUAWEI' },
  { pattern: /(?:^|[\s(/,\-])jbl(?:$|[\s)/,\-])/i, label: 'JBL' },
  { pattern: /(?:^|[\s(/,\-])bose(?:$|[\s)/,\-])/i, label: 'BOSE' },
  { pattern: /(?:^|[\s(/,\-])edifier(?:$|[\s)/,\-])/i, label: 'EDIFIER' },
  { pattern: /(?:^|[\s(/,\-])(microsoft|surface)(?:$|[\s)/,\-])/i, label: 'MICROSOFT' },
  { pattern: /(?:^|[\s(/,\-])nintendo(?:$|[\s)/,\-])/i, label: 'NINTENDO' },
  { pattern: /(?:^|[\s(/,\-])playstation(?:$|[\s)/,\-])/i, label: 'SONY' },
  { pattern: /(?:^|[\s(/,\-])intel(?:$|[\s)/,\-])/i, label: 'INTEL' },
  { pattern: /(?:^|[\s(/,\-])amd(?:$|[\s)/,\-])/i, label: 'AMD' },
  { pattern: /(?:^|[\s(/,\-])nvidia(?:$|[\s)/,\-])/i, label: 'NVIDIA' },
];

const SUB_BRAND_ALIASES = [
  { pattern: /(?:^|[\s(/,\-])(rog|tuf|zenbook|vivobook)(?:$|[\s)/,\-])/i, label: 'ASUS' },
  { pattern: /(?:^|[\s(/,\-])(legion|thinkpad|ideapad|loq)(?:$|[\s)/,\-])/i, label: 'LENOVO' },
  { pattern: /(?:^|[\s(/,\-])(predator|nitro|aspire)(?:$|[\s)/,\-])/i, label: 'ACER' },
  { pattern: /(?:^|[\s(/,\-])(katana|cyborg)(?:$|[\s)/,\-])/i, label: 'MSI' },
  { pattern: /(?:^|[\s(/,\-])(alienware|inspiron|vostro|latitude)(?:$|[\s)/,\-])/i, label: 'DELL' },
  { pattern: /(?:^|[\s(/,\-])(omen|victus|pavilion|probook)(?:$|[\s)/,\-])/i, label: 'HP' },
  { pattern: /(?:^|[\s(/,\-])(ryzen|radeon)(?:$|[\s)/,\-])/i, label: 'AMD' },
  { pattern: /(?:^|[\s(/,\-])(geforce|rtx)(?:$|[\s)/,\-])/i, label: 'NVIDIA' },
];

export const getProductBrand = (product) => {
  if (!product) return 'CTUT Gear';

  const explicitBrand =
    product.thuongHieu ||
    product.hangSanXuat ||
    product.nhaSanXuat ||
    product.brand;
  if (typeof explicitBrand === 'string' && explicitBrand.trim()) {
    return explicitBrand.trim().toUpperCase();
  }

  if (typeof product.thongSoKyThuat === 'string' && product.thongSoKyThuat.trim()) {
    const specMatch = product.thongSoKyThuat.match(
      /(?:hãng\s*sản\s*xuất|thương\s*hiệu|nhà\s*sản\s*xuất|brand)\s*[:\-]\s*([^\n,;]+)/i
    );
    if (specMatch && specMatch[1]?.trim()) {
      return specMatch[1].trim().toUpperCase();
    }
  }

  const name = product.tenSanPham || '';
  for (const item of PRIMARY_BRANDS) {
    if (item.pattern.test(name)) {
      return item.label;
    }
  }
  for (const item of SUB_BRAND_ALIASES) {
    if (item.pattern.test(name)) {
      return item.label;
    }
  }

  const supplier = product.tenNhaCungCap || product.nhaCungCap;
  if (typeof supplier === 'string' && supplier.trim()) {
    return supplier.trim().toUpperCase();
  }

  return 'CTUT Gear';
};
