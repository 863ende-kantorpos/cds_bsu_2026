
    const demoData = [
      {
        voucher: "BGU530819151119300011",
        nik: "5308191511930001",
        name: "NOVIAN ALBERT O TONDA",
        company: "RSUD ENDE - PEMKAB ENDE",
        address: "JALAN PROF DR. W.Z. YOHANES",
        amount: "600000",
        tanggal_cetak: ""
      }
    ];

    const demoUsers = [
      { username: "admin", password: "admin", nama: "EDISON LEONA", role_user: "super_user" }
    ];

    let currentRow = null;

    function getConfig() {
      return JSON.parse(localStorage.getItem("bsuSheetConfig") || "null");
    }

    function parseCSV(text) {
      const rows = [];
      let row = [];
      let value = "";
      let quoted = false;

      for (let i = 0; i < text.length; i++) {
        const char = text[i];
        const next = text[i + 1];
        if (char === '"' && quoted && next === '"') {
          value += '"';
          i++;
        } else if (char === '"') {
          quoted = !quoted;
        } else if (char === "," && !quoted) {
          row.push(value.trim());
          value = "";
        } else if ((char === "\n" || char === "\r") && !quoted) {
          if (char === "\r" && next === "\n") i++;
          row.push(value.trim());
          if (row.some(cell => cell !== "")) rows.push(row);
          row = [];
          value = "";
        } else {
          value += char;
        }
      }
      if (value !== "" || row.length) {
        row.push(value.trim());
        rows.push(row);
      }
      return rows;
    }

    async function fetchSheet(sheetName) {
      const config = getConfig();
      if (!config || !config.sheetId) throw new Error("Sheet belum dikonfigurasi");
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(config.sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Gagal mengambil data Google Sheet");
      const csv = await response.text();
      const rows = parseCSV(csv);
      if (!rows.length) return [];
      const headers = rows.shift().map(h => h.toLowerCase().trim());
      return rows.map(values => Object.fromEntries(headers.map((header, i) => [header, values[i] || ""])));
    }

    function normalizeRow(row) {
      return {
        voucher: row.voucher || row["no voucher"] || "",
        nik: row.nik || row["no pensiun / nik"] || row["no_pensiun"] || row["nik / no. pensiun"] || "",
        name: row.nama || "",
        company: row.nama_perusahaan || row["nama perusahaan"] || "",
        address: row.alamat_perusahaan || row["alamat perusahaan"] || "",
        amount: row.besar_uang || row["besar uang"] || row.bsu || "0",
        tanggal_cetak: row.tanggal_cetak || row["tanggal cetak"] || ""
      };
    }

    function rupiah(value) {
      const number = Number(String(value).replace(/[^0-9.-]/g, "")) || 0;
      return "Rp" + number.toLocaleString("id-ID");
    }

    function today() {
      return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit", month: "2-digit", year: "numeric"
      }).format(new Date()).replace(/\./g, "/");
    }

    function showRow(row) {
      currentRow = normalizeRow(row);
      document.getElementById("emptyState").style.display = "none";
      document.getElementById("dataContent").classList.add("active");
      const name = currentRow.name || "-";
      document.getElementById("avatar").textContent = name.charAt(0).toUpperCase();
      document.getElementById("personName").textContent = name;
      document.getElementById("personNik").textContent = currentRow.nik;
      document.getElementById("personAmount").textContent = rupiah(currentRow.amount);
      document.getElementById("voucher").textContent = currentRow.voucher;
      document.getElementById("nik").textContent = currentRow.nik;
      document.getElementById("company").textContent = currentRow.company;
      document.getElementById("address").textContent = currentRow.address;
    }

    function resetView() {
      currentRow = null;
      document.getElementById("nikInput").value = "";
      document.getElementById("dataContent").classList.remove("active");
      document.getElementById("emptyState").style.display = "grid";
      document.getElementById("statusText").textContent = "Siap";
    }

    async function searchData(query) {
      const status = document.getElementById("statusText");
      status.textContent = "Memuat...";
      let rows = [];

      try {
        const config = getConfig();
        if (config && config.sheetId) {
          rows = await fetchSheet(config.sheetData || "Data");
        } else {
          rows = demoData;
        }
      } catch (error) {
        status.textContent = "Koneksi gagal";
        alert(error.message + "\n\nGunakan pengaturan untuk memasukkan Sheet ID.");
        return;
      }

      const found = rows.find(row => {
        const normalized = normalizeRow(row);
        return String(normalized.nik).trim() === query ||
               String(normalized.voucher).trim() === query;
      });

      if (found) {
        showRow(found);
        status.textContent = "Data dimuat";
      } else {
        resetView();
        status.textContent = "Tidak ditemukan";
        alert("Data tidak ditemukan untuk NIK / voucher: " + query);
      }
    }

    async function login(username, password) {
      const config = getConfig();
      if (config && config.sheetId) {
        try {
          const users = await fetchSheet(config.sheetUser || "User");
          const found = users.find(row =>
            String(row.username || "").trim() === username &&
            String(row.password || "").trim() === password
          );
          if (found) return found;
        } catch (error) {
          throw new Error(error.message);
        }
      }
      return demoUsers.find(row => row.username === username && row.password === password);
    }

    document.getElementById("loginForm").onsubmit = async event => {
      event.preventDefault();
      const username = document.getElementById("username").value.trim();
      const password = document.getElementById("password").value;
      const error = document.getElementById("loginError");
      error.textContent = "";
      try {
        const user = await login(username, password);
        if (!user) {
          error.textContent = "Username atau password salah.";
          return;
        }
        document.getElementById("loginScreen").classList.add("hidden");
        document.getElementById("nikInput").focus();
      } catch (loginError) {
        error.textContent = loginError.message;
      }
    };

    document.getElementById("searchForm").addEventListener("submit", event => {
      event.preventDefault();
      const query = document.getElementById("nikInput").value.trim();
      if (!query) {
        document.getElementById("nikInput").focus();
        return;
      }
      searchData(query);
    });

    document.getElementById("resetBtn").addEventListener("click", resetView);

    const settingsModal = document.getElementById("settingsModal");
    document.getElementById("settingsBtn").addEventListener("click", () => {
      const config = getConfig();
      document.getElementById("sheetIdInput").value = config?.sheetId || "";
      document.getElementById("sheetDataName").value = config?.sheetData || "Data";
      document.getElementById("sheetUserName").value = config?.sheetUser || "User";
      settingsModal.classList.add("open");
    });
    document.getElementById("settingsClose").addEventListener("click", () => settingsModal.classList.remove("open"));
    document.getElementById("settingsSave").addEventListener("click", () => {
      const sheetId = document.getElementById("sheetIdInput").value.trim();
      if (!sheetId) {
        localStorage.removeItem("bsuSheetConfig");
      } else {
        localStorage.setItem("bsuSheetConfig", JSON.stringify({
          sheetId,
          sheetData: document.getElementById("sheetDataName").value.trim() || "Data",
          sheetUser: document.getElementById("sheetUserName").value.trim() || "User"
        }));
      }
      settingsModal.classList.remove("open");
    });

    function openPrintModal() {
      if (!currentRow) return;
      document.getElementById("rVoucher").textContent = currentRow.voucher;
      document.getElementById("rNik").textContent = currentRow.nik;
      document.getElementById("rName").textContent = currentRow.name;
      document.getElementById("rCompany").textContent = currentRow.company;
      document.getElementById("rAddress").textContent = currentRow.address;
      document.getElementById("rAmount").textContent = rupiah(currentRow.amount);
      document.getElementById("rDate").textContent = today();
      const qrData = encodeURIComponent(
        `${currentRow.voucher}|${currentRow.nik}|${currentRow.name}|${currentRow.amount}`
      );
      document.getElementById("receiptQr").src =
        `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${qrData}`;
      document.getElementById("printModal").classList.add("open");
    }

    document.getElementById("previewBtn").addEventListener("click", openPrintModal);
    document.getElementById("printTopBtn").addEventListener("click", openPrintModal);

    function closePrintModal() {
      document.getElementById("printModal").classList.remove("open");
    }
    document.getElementById("printClose").addEventListener("click", closePrintModal);
    document.getElementById("printModalClose").addEventListener("click", closePrintModal);
    document.getElementById("printBtn").addEventListener("click", () => window.print());
  
