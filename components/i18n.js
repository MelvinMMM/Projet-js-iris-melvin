import i18next from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      searchPlaceholder: 'Search...',
      filters: 'Filters',
      category: 'Category',
      start: 'Start rotation',
      stop: 'Pause rotation',
      hoverCountry: 'Hover over a country',
      localTime: '🕒 Local time',
      languages: '🗣️ Languages',
      population: '👥 Population',
      noResults: 'No results',
      wildfires: 'Wildfires',
      volcanoes: 'Volcanoes',
      severeStorms: 'Severe Storms',
      seaLakeIce: 'Sea/Lake Ice',
      earthquakes: 'Earthquakes',
      floods: 'Floods',
      type: 'Type',
      latitude: 'Latitude',
      longitude: 'Longitude',
      moreInfo: 'Learn more',
      close: 'Close',
      loadError: 'Failed to load data. Please try again later.'
    }
  },
  fr: {
    translation: {
      searchPlaceholder: 'Rechercher...',
      filters: 'Filtres',
      category: 'Catégorie',
      start: 'Démarrer la rotation',
      stop: 'Mettre en pause la rotation',
      hoverCountry: 'Survolez un pays',
      localTime: '🕒 Heure locale',
      languages: '🗣️ Langues',
      population: '👥 Population',
      noResults: 'Aucun résultat',
      wildfires: 'Feux de forêt',
      volcanoes: 'Volcans',
      severeStorms: 'Tempêtes',
      seaLakeIce: 'Glaces',
      earthquakes: 'Séismes',
      floods: 'Inondations',
      type: 'Type',
      latitude: 'Latitude',
      longitude: 'Longitude',
      moreInfo: 'En savoir plus',
      close: 'Fermer',
      loadError: 'Impossible de charger les données. Veuillez réessayer plus tard.'
    }
  },
  es: {
    translation: {
      searchPlaceholder: 'Buscar...',
      filters: 'Filtros',
      category: 'Categoría',
      start: 'Iniciar rotación',
      stop: 'Pausar rotación',
      hoverCountry: 'Pasa el cursor sobre un país',
      localTime: '🕒 Hora local',
      languages: '🗣️ Idiomas',
      population: '👥 Población',
      noResults: 'Sin resultados',
      wildfires: 'Incendios forestales',
      volcanoes: 'Volcanes',
      severeStorms: 'Tormentas severas',
      seaLakeIce: 'Hielo marino/lacustre',
      earthquakes: 'Terremotos',
      floods: 'Inundaciones',
      type: 'Tipo',
      latitude: 'Latitud',
      longitude: 'Longitud',
      moreInfo: 'Saber más',
      close: 'Cerrar',
      loadError: 'Error al cargar los datos. Inténtalo de nuevo más tarde.'
    }
  },
  de: {
    translation: {
      searchPlaceholder: 'Suchen...',
      filters: 'Filter',
      category: 'Kategorie',
      start: 'Rotation starten',
      stop: 'Rotation pausieren',
      hoverCountry: 'Fahre über ein Land',
      localTime: '🕒 Ortszeit',
      languages: '🗣️ Sprachen',
      population: '👥 Bevölkerung',
      noResults: 'Keine Ergebnisse',
      wildfires: 'Waldbrände',
      volcanoes: 'Vulkane',
      severeStorms: 'Schwere Stürme',
      seaLakeIce: 'Meeres-/Seeeis',
      earthquakes: 'Erdbeben',
      floods: 'Überschwemmungen',
      type: 'Typ',
      latitude: 'Breitengrad',
      longitude: 'Längengrad',
      moreInfo: 'Mehr erfahren',
      close: 'Schließen',
      loadError: 'Daten konnten nicht geladen werden. Bitte später erneut versuchen.'
    }
  },
  hi: {
    translation: {
      searchPlaceholder: 'खोजें...',
      filters: 'फ़िल्टर',
      category: 'श्रेणी',
      start: 'घुमाव शुरू करें',
      stop: 'घुमाव रोकें',
      hoverCountry: 'किसी देश पर होवर करें',
      localTime: '🕒 स्थानीय समय',
      languages: '🗣️ भाषाएं',
      population: '👥 जनसंख्या',
      noResults: 'कोई परिणाम नहीं',
      wildfires: 'जंगल की आग',
      volcanoes: 'ज्वालामुखी',
      severeStorms: 'भयंकर तूफ़ान',
      seaLakeIce: 'समुद्र/झील की बर्फ',
      earthquakes: 'भूकंप',
      floods: 'बाढ़',
      type: 'प्रकार',
      latitude: 'अक्षांश',
      longitude: 'देशांतर',
      moreInfo: 'अधिक जानें',
      close: 'बंद करें',
      loadError: 'डेटा लोड करने में विफल। कृपया बाद में पुनः प्रयास करें।'
    }
  },
  zh: {
    translation: {
      searchPlaceholder: '搜索...',
      filters: '筛选',
      category: '分类',
      start: '开始旋转',
      stop: '暂停旋转',
      hoverCountry: '将鼠标悬停在国家上',
      localTime: '🕒 当地时间',
      languages: '🗣️ 语言',
      population: '👥 人口',
      noResults: '无结果',
      wildfires: '野火',
      volcanoes: '火山',
      severeStorms: '强风暴',
      seaLakeIce: '海/湖冰',
      earthquakes: '地震',
      floods: '洪水',
      type: '类型',
      latitude: '纬度',
      longitude: '经度',
      moreInfo: '了解更多',
      close: '关闭',
      loadError: '加载数据失败，请稍后重试。'
    }
  }
};

i18next
  .use(LanguageDetector)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export function updateDOMTranslation() {
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const key = element.getAttribute('data-i18n');
    element.textContent = i18next.t(key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
    const key = element.getAttribute('data-i18n-placeholder');
    element.placeholder = i18next.t(key);
  });
}

export default i18next;
