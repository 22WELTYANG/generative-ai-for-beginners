const locateBtn = document.getElementById('locateBtn');
const searchBtn = document.getElementById('searchBtn');
const cityInput = document.getElementById('cityInput');
const statusEl = document.getElementById('status');
const weatherCard = document.getElementById('weatherCard');
const tipsCard = document.getElementById('tipsCard');

const weatherCodeMap = {
  0: '晴朗',
  1: '大部晴朗',
  2: '局部多云',
  3: '阴天',
  45: '有雾',
  48: '冻雾',
  51: '小毛毛雨',
  53: '中毛毛雨',
  55: '强毛毛雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  80: '阵雨',
  81: '中阵雨',
  82: '强阵雨',
  95: '雷暴'
};

function setStatus(message) {
  statusEl.textContent = message;
}

function formatNumber(value, unit = '') {
  if (value === undefined || value === null || Number.isNaN(value)) return '-';
  return `${Math.round(value)}${unit}`;
}

function buildTips(weather, daily) {
  const tips = [];
  const temp = weather.temperature_2m;
  const rainProb = daily.precipitation_probability_max?.[0] ?? 0;
  const uv = daily.uv_index_max?.[0] ?? 0;
  const wind = weather.wind_speed_10m ?? 0;

  if (temp >= 32) {
    tips.push('天气炎热，建议减少正午外出并及时补水。');
  } else if (temp <= 5) {
    tips.push('天气偏冷，建议穿保暖外套并注意手脚保暖。');
  } else {
    tips.push('气温较舒适，适合户外步行或轻运动。');
  }

  if (rainProb >= 60 || [61, 63, 65, 80, 81, 82, 95].includes(weather.weather_code)) {
    tips.push('降雨概率较高，出门建议携带雨伞并穿防滑鞋。');
  }

  if (uv >= 6) {
    tips.push('紫外线较强，建议涂抹防晒并佩戴遮阳帽。');
  }

  if (wind >= 35) {
    tips.push('风力较大，建议远离高空坠物风险区域。');
  }

  if (weather.relative_humidity_2m >= 80) {
    tips.push('湿度较高，衣物晾晒时间会变长，注意室内通风。');
  }

  if (tips.length < 3) {
    tips.push('可根据体感温度调整穿搭，随时关注天气变化。');
  }

  return tips;
}

function renderWeather(locationName, weatherData) {
  const { current, daily } = weatherData;
  const condition = weatherCodeMap[current.weather_code] || '未知天气';

  document.getElementById('locationName').textContent = locationName;
  document.getElementById('temp').textContent = formatNumber(current.temperature_2m, '°C');
  document.getElementById('feelsLike').textContent = formatNumber(current.apparent_temperature, '°C');
  document.getElementById('condition').textContent = condition;
  document.getElementById('wind').textContent = formatNumber(current.wind_speed_10m, ' km/h');
  document.getElementById('humidity').textContent = formatNumber(current.relative_humidity_2m, '%');
  document.getElementById('rainProb').textContent = formatNumber(daily.precipitation_probability_max?.[0], '%');
  document.getElementById('uv').textContent = formatNumber(daily.uv_index_max?.[0]);
  document.getElementById('tempRange').textContent = `${formatNumber(daily.temperature_2m_min?.[0], '°C')} ~ ${formatNumber(daily.temperature_2m_max?.[0], '°C')}`;

  const tips = buildTips(current, daily);
  document.getElementById('tipsList').innerHTML = tips.map((tip) => `<li>${tip}</li>`).join('');

  weatherCard.classList.remove('hidden');
  tipsCard.classList.remove('hidden');
}

async function fetchWeather(latitude, longitude) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', latitude);
  url.searchParams.set('longitude', longitude);
  url.searchParams.set(
    'current',
    'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m'
  );
  url.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max'
  );
  url.searchParams.set('timezone', 'auto');

  const response = await fetch(url);
  if (!response.ok) throw new Error('天气接口请求失败');
  return response.json();
}

async function reverseGeocode(latitude, longitude) {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
  );
  if (!response.ok) return `纬度 ${latitude.toFixed(2)}, 经度 ${longitude.toFixed(2)}`;
  const data = await response.json();
  return data.address?.city || data.address?.town || data.address?.state || data.display_name;
}

async function geocodeCity(cityName) {
  const response = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=zh&format=json`
  );

  if (!response.ok) throw new Error('城市查询失败');
  const data = await response.json();

  if (!data.results || !data.results.length) {
    throw new Error('未找到该城市，请检查拼写');
  }

  const place = data.results[0];
  return {
    name: `${place.name}${place.admin1 ? `, ${place.admin1}` : ''}${place.country ? `, ${place.country}` : ''}`,
    latitude: place.latitude,
    longitude: place.longitude
  };
}

async function queryByCoordinates(latitude, longitude, nameHint = null) {
  setStatus('正在获取天气数据，请稍候...');
  try {
    const [weather, resolvedName] = await Promise.all([
      fetchWeather(latitude, longitude),
      nameHint ? Promise.resolve(nameHint) : reverseGeocode(latitude, longitude)
    ]);
    renderWeather(resolvedName, weather);
    setStatus(`已更新：${resolvedName}`);
  } catch (error) {
    setStatus(`查询失败：${error.message}`);
  }
}

locateBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    setStatus('你的浏览器不支持定位，请尝试手动输入城市。');
    return;
  }

  setStatus('正在请求定位权限...');
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      queryByCoordinates(latitude, longitude);
    },
    () => {
      setStatus('定位失败，请检查浏览器定位权限或手动输入城市。');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

searchBtn.addEventListener('click', async () => {
  const city = cityInput.value.trim();
  if (!city) {
    setStatus('请先输入城市名称。');
    return;
  }

  setStatus(`正在查询城市：${city}`);
  try {
    const place = await geocodeCity(city);
    queryByCoordinates(place.latitude, place.longitude, place.name);
  } catch (error) {
    setStatus(`查询失败：${error.message}`);
  }
});
