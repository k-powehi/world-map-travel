(function () {
  const WORLD_VIEW = {
    center: [22, 15],
    zoom: 2,
  };

  // 初始化地圖
  const map = L.map("map", {
    center: WORLD_VIEW.center,
    zoom: WORLD_VIEW.zoom,
    minZoom: 2,
    maxZoom: 18,
    worldCopyJump: true,
  });

  // 多種英文地名底圖圖層（免 API Key，避免顯示當地文字）
  const baseLayers = {
    "標準地圖 - 英文地名 (Esri Street)": L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri &mdash; Source: Esri, HERE, Garmin, USGS",
        maxZoom: 19,
      }
    ),
    "簡約淺色 - 英文地名 (Esri Light Gray)": L.layerGroup([
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
          maxZoom: 16,
        }
      ),
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "&copy; Esri",
          maxZoom: 16,
        }
      ),
    ]),
    "深色模式 - 英文地名 (Esri Dark Gray)": L.layerGroup([
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
          maxZoom: 16,
        }
      ),
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "&copy; Esri",
          maxZoom: 16,
        }
      ),
    ]),
    "衛星影像 - 英文地名 (Esri)": L.layerGroup([
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          attribution:
            "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
          maxZoom: 18,
        }
      ),
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "&copy; Esri",
          maxZoom: 18,
        }
      ),
    ]),
  };

  // 預設使用英文地名的標準地圖
  baseLayers["標準地圖 - 英文地名 (Esri Street)"].addTo(map);
  L.control.layers(baseLayers, null, { position: "topright" }).addTo(map);

  // 加入比例尺
  L.control.scale({ metric: true, imperial: false, position: "bottomleft" }).addTo(map);

  // 建立自訂標記圖示
  function createLocationIcon(location) {
    const featuredClass = location.featured ? " featured" : "";
    return L.divIcon({
      className: "custom-pin-wrapper",
      html: `
        <div class="custom-pin${featuredClass}">
          <span class="custom-pin-dot"></span>
          <span class="custom-pin-label">${location.name}</span>
        </div>
      `,
      iconSize: [80, 44],
      iconAnchor: [40, 14],
    });
  }

  // 放置地標標記並依區域分類建立快捷按鈕
  const regionTabsEl = document.getElementById("region-tabs");
  const cityDrawerEl = document.getElementById("city-drawer");
  const cityDrawerTitleEl = document.getElementById("city-drawer-title");
  const cityButtonsEl = document.getElementById("city-buttons");
  const closeDrawerBtn = document.getElementById("close-drawer-btn");
  const quickNavEl = document.querySelector(".quick-nav");

  const markerMap = new Map();
  const regionGroups = new Map();
  let activeRegion = null;

  const REGION_ORDER = ["亞洲", "歐洲", "美洲", "大洋洲", "非洲", "其他"];

  window.LOCATIONS.forEach((location) => {
    const marker = L.marker(location.coords, {
      icon: createLocationIcon(location),
      title: `${location.name} (${location.englishName})`,
      alt: `${location.name} 地標標記`,
    }).addTo(map);

    marker.bindTooltip(
      `<strong>${location.name}</strong> <span style="opacity:0.8">${location.englishName}</span><span class="tooltip-sub">點擊前往查看照片 →</span>`,
      {
        direction: "top",
        offset: [0, -14],
        className: "marker-tooltip",
      }
    );

    // 滑鼠按下標記時，跳轉到另一頁顯示該地照片
    marker.on("click", function () {
      window.location.href = `location.html?id=${encodeURIComponent(location.id)}`;
    });

    markerMap.set(location.id, marker);

    // 依區域分組（未指定則歸類為「其他」）
    const region = location.region || "其他";
    if (!regionGroups.has(region)) {
      regionGroups.set(region, []);
    }
    regionGroups.get(region).push(location);
  });

  // 依照預設順序排列區域標籤，自訂新區域接在後面
  const sortedRegions = Array.from(regionGroups.keys()).sort((a, b) => {
    const idxA = REGION_ORDER.indexOf(a);
    const idxB = REGION_ORDER.indexOf(b);
    if (idxA === -1 && idxB === -1) return a.localeCompare(b, "zh-Hant");
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  function closeCityDrawer() {
    activeRegion = null;
    cityDrawerEl.classList.add("hidden");
    regionTabsEl.querySelectorAll(".region-tab").forEach((tab) => {
      tab.classList.remove("active");
      tab.setAttribute("aria-selected", "false");
    });
  }

  function openCityDrawer(region) {
    if (activeRegion === region) {
      closeCityDrawer();
      return;
    }
    activeRegion = region;

    regionTabsEl.querySelectorAll(".region-tab").forEach((tab) => {
      const isMatch = tab.dataset.region === region;
      tab.classList.toggle("active", isMatch);
      tab.setAttribute("aria-selected", String(isMatch));
    });

    const locations = regionGroups.get(region) || [];
    cityDrawerTitleEl.textContent = `${region}（${locations.length}）`;
    cityButtonsEl.innerHTML = "";

    locations.forEach((location) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "city-btn";
      btn.textContent = location.name;
      btn.title = `飛至 ${location.name} (${location.country})`;
      btn.addEventListener("click", function () {
        const marker = markerMap.get(location.id);
        map.flyTo(location.coords, location.id === "hong-kong" ? 10 : 6, {
          duration: 1.2,
        });
        if (marker) {
          marker.openTooltip();
        }
        closeCityDrawer();
      });
      cityButtonsEl.appendChild(btn);
    });

    cityDrawerEl.classList.remove("hidden");
  }

  sortedRegions.forEach((region) => {
    const count = regionGroups.get(region).length;
    const tab = document.createElement("button");
    tab.type = "button";
    tab.role = "tab";
    tab.className = "region-tab";
    tab.dataset.region = region;
    tab.setAttribute("aria-selected", "false");
    tab.innerHTML = `${region} <span class="region-count">${count}</span>`;
    tab.addEventListener("click", function () {
      openCityDrawer(region);
    });
    regionTabsEl.appendChild(tab);
  });

  closeDrawerBtn.addEventListener("click", closeCityDrawer);

  // 點擊地圖或按 Esc 時自動收合分類選單
  map.on("click", closeCityDrawer);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeCityDrawer();
    }
  });
  document.addEventListener("click", function (event) {
    if (activeRegion && !quickNavEl.contains(event.target)) {
      closeCityDrawer();
    }
  });

  // 如果從照片頁返回並帶有 focus 參數，平滑定位回該地點
  const params = new URLSearchParams(window.location.search);
  const focusId = params.get("focus");
  if (focusId) {
    const target = window.LOCATIONS.find((item) => item.id === focusId);
    if (target) {
      map.setView(target.coords, target.id === "hong-kong" ? 9 : 5);
      const marker = markerMap.get(focusId);
      if (marker) {
        setTimeout(() => marker.openTooltip(), 300);
      }
    }
  }

  // 回到世界全覽
  document.getElementById("reset-view-btn").addEventListener("click", function () {
    map.closePopup();
    map.flyTo(WORLD_VIEW.center, WORLD_VIEW.zoom, { duration: 1.0 });
  });

  // 即時座標顯示
  const coordsPanel = document.getElementById("coords-panel");
  function formatCoord(value, posLabel, negLabel) {
    return `${Math.abs(value).toFixed(4)}° ${value >= 0 ? posLabel : negLabel}`;
  }

  map.on("mousemove", function (event) {
    const { lat, lng } = event.latlng;
    const wrappedLng = ((((lng + 180) % 360) + 360) % 360) - 180;
    coordsPanel.textContent = `經緯度：${formatCoord(lat, "N", "S")} , ${formatCoord(
      wrappedLng,
      "E",
      "W"
    )}`;
  });
})();
