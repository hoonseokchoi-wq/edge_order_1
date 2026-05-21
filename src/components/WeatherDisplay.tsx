import React, { useState, useEffect } from 'react';

interface WeatherData {
  city: string;
  temperature: number;
  weatherCode: number;
  loading: boolean;
  error: boolean;
}

const getWeatherEmoji = (code: number): string => {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  if (code <= 67) return '🌧️';
  if (code <= 77) return '🌨️';
  if (code <= 82) return '🌧️';
  if (code <= 86) return '🌨️';
  return '⛈️';
};

const getWeatherDescription = (code: number): string => {
  if (code === 0) return '맑음';
  if (code <= 3) return '구름';
  if (code <= 48) return '안개';
  if (code <= 67) return '비';
  if (code <= 77) return '눈';
  if (code <= 82) return '소나기';
  if (code <= 86) return '눈';
  return '뇌우';
};

export const WeatherDisplay: React.FC = () => {
  const [wonju, setWonju] = useState<WeatherData>({
    city: '원주',
    temperature: 0,
    weatherCode: 0,
    loading: true,
    error: false,
  });

  const [chungju, setChungju] = useState<WeatherData>({
    city: '충주',
    temperature: 0,
    weatherCode: 0,
    loading: true,
    error: false,
  });

  useEffect(() => {
    const fetchWeather = async (
      lat: number,
      lon: number,
      setter: React.Dispatch<React.SetStateAction<WeatherData>>,
      cityName: string,
    ) => {
      try {
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Asia/Seoul`,
        );
        const data = await response.json();
        
        setter({
          city: cityName,
          temperature: Math.round(data.current.temperature_2m),
          weatherCode: data.current.weather_code,
          loading: false,
          error: false,
        });
      } catch (error) {
        console.error(`${cityName} 날씨 로드 실패:`, error);
        setter((prev) => ({ ...prev, loading: false, error: true }));
      }
    };

    // 원주: 37.3422°N, 127.9202°E
    fetchWeather(37.3422, 127.9202, setWonju, '원주');
    
    // 충주: 36.9910°N, 127.9260°E
    fetchWeather(36.9910, 127.9260, setChungju, '충주');

    // 10분마다 업데이트
    const interval = setInterval(() => {
      fetchWeather(37.3422, 127.9202, setWonju, '원주');
      fetchWeather(36.9910, 127.9260, setChungju, '충주');
    }, 600000);

    return () => clearInterval(interval);
  }, []);

  const renderWeather = (weather: WeatherData) => {
    if (weather.loading) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          backgroundColor: '#2a2f3e',
          borderRadius: '8px',
        }}>
          <span style={{ fontSize: '14px', color: '#8b92a7' }}>
            {weather.city} 로딩중...
          </span>
        </div>
      );
    }

    if (weather.error) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          backgroundColor: '#2a2f3e',
          borderRadius: '8px',
        }}>
          <span style={{ fontSize: '14px', color: '#8b92a7' }}>
            {weather.city} -
          </span>
        </div>
      );
    }

    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 16px',
        backgroundColor: '#2a2f3e',
        borderRadius: '8px',
      }}>
        <span style={{ fontSize: '18px' }}>
          {getWeatherEmoji(weather.weatherCode)}
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <span style={{ fontSize: '13px', color: '#ffffff', fontWeight: 600 }}>
            {weather.city}
          </span>
          <span style={{ fontSize: '12px', color: '#8b92a7' }}>
            {weather.temperature}°C · {getWeatherDescription(weather.weatherCode)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div style={{
      display: 'flex',
      gap: '12px',
      alignItems: 'center',
    }}>
      {renderWeather(wonju)}
      {renderWeather(chungju)}
    </div>
  );
};
