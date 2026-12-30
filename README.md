# TECHORA Frontend (React + TypeScript + Vite)

Giao diện người dùng (Storefront) và Cổng quản trị vận hành (Admin & Staff Portal) cho hệ thống bán lẻ thiết bị công nghệ chính hãng **TECHORA**, xây dựng với **React 18**, **TypeScript**, **Vite**, **Tailwind CSS** và **Zustand**.

> Backend đồng hành: [Techora](https://github.com/NguyenTheMinh030204/Techora)

---

## Mục lục

- [Giao diện thực tế](#giao-diện-thực-tế)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Tính năng & Phân hệ](#tính-năng--phân-hệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Hướng dẫn Cài đặt & Khởi chạy](#hướng-dẫn-cài-đặt--khởi-chạy)
- [Tài khoản đăng nhập mẫu](#tài-khoản-đăng-nhập-mẫu)
- [Build & Kiểm thử](#build--kiểm-thử)

---

## Giao diện thực tế

### Storefront — Giao diện Khách hàng

| Màn hình chào mừng (`/welcome`) | Đăng nhập & Xác thực (`/auth`) |
| :---: | :---: |
| ![Welcome Showcase](docs/screenshots/01-welcome.png) | ![Auth Login](docs/screenshots/02-auth-login.png) |

| Trang chủ Storefront (`/`) | Danh mục & Bộ lọc sản phẩm (`/products`) |
| :---: | :---: |
| ![Home Storefront](docs/screenshots/03-home-storefront.png) | ![Product Catalog](docs/screenshots/04-product-catalog.png) |

| Chi tiết sản phẩm & Biến thể (`/product/:id`) | Giỏ hàng & Mã giảm giá (`/cart`) |
| :---: | :---: |
| ![Product Detail](docs/screenshots/05-product-detail.png) | ![Shopping Cart](docs/screenshots/06-cart.png) |

### Admin & Staff Portal (`/admin`)

| Tổng quan & Cảnh báo tồn (`?tab=dashboard`) | Điều phối đơn hàng (`?tab=orders`) |
| :---: | :---: |
| ![Admin Dashboard](docs/screenshots/07-admin-dashboard.png) | ![Admin Orders](docs/screenshots/08-admin-orders.png) |

| Sản phẩm & Quản trị SKU (`?tab=products`) | Kho hàng & Quản lý IMEI/Serial (`?tab=inventory`) |
| :---: | :---: |
| ![Admin Products](docs/screenshots/09-admin-products.png) | ![Admin Inventory](docs/screenshots/10-admin-inventory.png) |

---

## Công nghệ sử dụng

| Hạng mục | Công nghệ / Phiên bản |
| :--- | :--- |
| **Core** | React 18.3, TypeScript 5.6, Vite 6.1 |
| **Routing** | React Router DOM 7.1 (`lazy()` code-splitting cho các trang phụ & Admin Portal) |
| **State Management** | Zustand 5.0 (`authStore`, `cartStore`, `wishlistStore`, `compareStore`, `notificationStore`, `toastStore`, `themeStore`) |
| **HTTP & Realtime** | Axios 1.7 (tự động refresh token single-flight), `@microsoft/signalr` 11.0, Server-Sent Events (SSE) |
| **Styling & Icons** | Tailwind CSS 3.4, Lucide React (`lucide-react`) |
| **Authentication** | Email/SĐT + Mật khẩu, OTP 2 lớp, Google OAuth (`@react-oauth/google`) |

---

## Tính năng & Phân hệ

### 1. Storefront (Khách hàng)
- **Trang chào mừng & Trang chủ**: Màn hình `/welcome` tương tác cùng doodle crew, banner Hero Carousel, Flash Sale đếm ngược, dải thương hiệu nổi bật và các nhóm ngành hàng.
- **Tìm kiếm & Lọc sản phẩm (`/products`)**: Lọc động theo dữ liệu thực tế từ CSDL (danh mục đa cấp, thương hiệu, khoảng giá, RAM/ROM, thông số), gợi ý tìm kiếm và lưu lịch sử tìm kiếm.
- **Chi tiết sản phẩm (`/product/:id`)**: Gallery ảnh thu nhỏ, chọn biến thể màu sắc/cấu hình, bảng thông số kỹ thuật chi tiết, đánh giá kèm upload ảnh và gợi ý sản phẩm tương tự.
- **So sánh & Yêu thích (`/compare`, `/wishlist`)**: So sánh thông số giữa các thiết bị và lưu sản phẩm quan tâm.
- **Giỏ hàng & Thanh toán (`/cart`, `/checkout`, `/qr-pay/:token`)**: Áp dụng Voucher, tự động tính khuyến mãi, thanh toán COD hoặc quét mã QR trên điện thoại cập nhật trạng thái đơn realtime.
- **Hậu mãi & Hỗ trợ (`/orders`, `/account`, `/faq`, `/notifications`)**: Theo dõi tiến trình đơn hàng, tra cứu bảo hành theo IMEI, gửi yêu cầu đổi/trả hàng trong 7 ngày, quản lý sổ địa chỉ, tạo & trao đổi 2 chiều trên phiếu hỗ trợ (Support Ticket thread) và Live Chat trực tiếp với nhân viên.

### 2. Admin & Staff Portal (`/admin`, `/portal`)
- Tự động phân quyền tab theo vai trò `ADMIN` và `STAFF`, đồng bộ dữ liệu thời gian thực qua SSE (`portalRealtime`) và SignalR (`chatRealtime`).
- Bao gồm 14 phân hệ quản trị:
  - `DASHBOARD` *(Admin)*: Thống kê doanh thu, đơn hàng, top sản phẩm bán chạy, cảnh báo SKU dưới ngưỡng tồn an toàn.
  - `ORDERS`, `SHIPMENTS`, `RETURNS`: Điều phối đơn hàng, quản lý vận đơn và xử lý yêu cầu đổi trả 7 ngày / hoàn tiền.
  - `INVENTORY`: Theo dõi tồn vật lý (`OnHand`), giữ chỗ (`Reserved`), khả dụng (`Available`), điều chỉnh kho và quản lý danh sách IMEI/Serial.
  - `PRODUCTS`, `CATEGORIES`, `BRANDS`: Quản lý danh mục, thương hiệu, biến thể SKU, thông số kỹ thuật và upload ảnh lên MinIO.
  - `PROMOTIONS` *(Admin)*: Thiết lập chiến dịch Flash Sale và Voucher giảm giá.
  - `USERS` *(Admin)*, `REVIEWS`, `LIVE_CHAT` *(Staff)*, `FAQS`, `AUDIT` *(Admin)*: Quản trị tài khoản/phân quyền (kèm thống kê đơn & chi tiêu), kiểm duyệt đánh giá & trao đổi 2 chiều trên ticket hỗ trợ, chat trực tuyến với khách hàng và xem nhật ký hệ thống.

---

## Cấu trúc thư mục

```text
TECHORA-Fontend/
├── public/
│   ├── assets/showcase/             # Ảnh sản phẩm tách nền phục vụ banner showcase
│   ├── banners/                     # Ảnh banner trang chủ
│   └── images/
├── docs/
│   └── screenshots/                 # Ảnh chụp màn hình Storefront & Admin Portal
├── src/
│   ├── components/                  # UI components (account, auth, chat, common, home, layout, order, portal, product, ui)
│   ├── hooks/                       # Custom hooks (useStorefrontRevalidate, useDebounce...)
│   ├── pages/                       # Các trang Storefront & portal/ (14 view của AdminPortalPage)
│   ├── services/                    # API client (apiClient.ts), SignalR & SSE services
│   ├── stores/                      # Zustand stores
│   ├── types/                       # TypeScript interfaces/DTOs
│   ├── utils/                       # Formatters, validators, errorMessage, categoryUtils...
│   └── App.tsx                      # Định tuyến, ErrorBoundary & AuthSessionMonitor
├── tests/                           # Unit tests với Node test runner
├── DESIGN.md                        # Tài liệu hệ thống thiết kế (Design Tokens & Components)
├── .nvmrc                           # Phiên bản Node.js khuyến nghị (Node 24 LTS)
├── .env.example                     # Biến môi trường mẫu (API URL, Google OAuth, Storage)
├── package.json
└── vite.config.ts                   # Cấu hình Vite port 3000 & proxy sang Backend :5080
```

---

## Hướng dẫn Cài đặt & Khởi chạy

### Yêu cầu
- [Node.js](https://nodejs.org/) `>= 22.15.0` (khuyến nghị Node 24 LTS theo `.nvmrc`; bắt buộc `>= 22.15.0` để chạy `npm test`)
- Backend [Techora](https://github.com/NguyenTheMinh030204/Techora) đang chạy tại `http://localhost:5080`

### Cài đặt & Chạy Development

```powershell
# Cài đúng phiên bản gói theo package-lock.json
npm ci

# Tùy chọn: copy .env.example sang .env nếu cần cấu hình Google OAuth / API URL riêng
Copy-Item .env.example .env

npm run dev
```

- Ứng dụng chạy tại: `http://localhost:3000`
- `vite.config.ts` mặc định proxy các đường dẫn `/api`, `/nextgen`, `/hubs` về `http://localhost:5080`.
- Ngoài ra `apiClient.ts` tự bám theo `window.location.hostname` trên cổng `5080` (hoặc dùng biến môi trường `VITE_API_BASE_URL`) để hỗ trợ quét QR thanh toán trên điện thoại cùng mạng LAN.

### Biến môi trường tùy chọn (`.env`)

| Biến | Mô tả | Mặc định |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Base URL của Backend API | `http://<hostname>:5080/api/v1` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID cho nút đăng nhập Google | *(trống)* |

---

## Tài khoản đăng nhập mẫu

Khi Backend chạy ở môi trường `Development`, có thể đăng nhập trực tiếp tại `/auth` bằng các tài khoản được seed sẵn:

| Vai trò | Email | Mật khẩu | Màn hình truy cập |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@techora.vn` | `Techora@123` | Storefront + `/admin` (đầy đủ phân hệ quản trị) |
| **STAFF** | `staff@techora.vn` | `Techora@123` | Storefront + `/admin` (vận hành & Live Chat) |
| **CUSTOMER** | `customer@techora.vn` | `Techora@123` | Storefront, giỏ hàng, thanh toán, đơn hàng & hỗ trợ |

---

## Build & Kiểm thử

```powershell
# Typecheck + Build production
npm run build

# Xem trước bản build production
npm run preview

# Chạy unit tests
npm test
```
