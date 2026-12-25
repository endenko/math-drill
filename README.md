# 🎯 MathDrill

**Luyện toán theo thời gian** — 3 mức độ khó, câu hỏi sinh ngẫu nhiên, chuỗi đúng.

## Tính năng

- 🌱🌱 **Dễ** — cộng, trừ, nhân · số từ 2–19
- ⚡ **Trung bình** — nhân/chia và % · số 2–12, câu % có đáp án số nguyên
- 🔥 **Khó** — phân số (cùng mẫu, rút gọn) và % · số cao
- ⏱️ **10 câu trong 60 giây** — thanh tiến độ + thời gian đếm ngược
- 🔥 **Chuỗi đúng** — đếm chuỗi và chuỗi dài nhất trong phiên
- 🏆 **Kỷ lục theo mức độ** — lưu vào localStorage
- 💾 **Dữ liệu rác** — `loadState` kiểm tra dữ liệu rác
- ⌨️ **Phím tắt** — phím số 1/2/3 chọn mức · `Esc` thoát
- 🧪 **14 unit test** (node:test) + kiểm tra toàn vẹn dữ liệu

## Cấu trúc

```
math-drill/
├── index.html        # Trang SPA (mức độ / phiên / kết quả)
├── style.css         # Dark glassmorphism
├── app.js            # Timer, state machine, render
├── js/
│   └── utils.js      # RNG (mulberry32), generateProblem, checkAnswer, recordResult (thuần)
├── tests/
│   └── utils.test.js # 14 tests
├── package.json
├── LICENSE
└── README.md
```

## Cách chạy

**Cách 1 — Mở trực tiếp:** `index.html` trong trình duyệt.

**Cách 2 — Local server:**
```bash
python3 -m http.server 8080
# mở http://127.0.0.1:8080/
```

## Chạy test

```bash
npm test
```

**14 tests pass** ✓

## Thuật toán

- **RNG** — Mulberry32 với hạt 32-bit; seed xác định → deterministic
- **Generator** — `generateProblem(level, rng)` tạo: easy (add/sub/mul), medium (mul/div/percent), hard (fraction addition/percent)
- **`checkAnswer`** — so sánh số (integer/fraction/decimal) với tolerance 1e-9
- **`recordResult`** — `best[level]` nâng lên, `games[level]` tăng, `last` lưu kết quả cuối

## License

MIT — xem file [LICENSE](./LICENSE).
