import {
	CreateStartUpPageContainer,
	ListContainerProperty,
	ListItemContainerProperty,
	OsEventTypeList,
	RebuildPageContainer,
	StartUpPageCreateResult,
	TextContainerProperty,
	TextContainerUpgrade,
	waitForEvenAppBridge,
} from '@evenrealities/even_hub_sdk'
import './style.css'

const API_URL = import.meta.env.DEV
	? '/api/daily'
	: 'https://ilev.in/daily/json.php'
const LANGUAGE_STORAGE_KEY = 'g2-daily-language'
const LEGACY_LANGUAGE_STORAGE_KEY = 'language'
// Read by the dashboard widget (public/widget/manifest.json), which cannot
// tell the phone's time zone itself, to ask ilev.in for the local day.
const TIME_ZONE_STORAGE_KEY = 'g2-daily-timezone'
const APP_VERSION = '0.5.5'
const CONTAINER_ID = 1
const CONTAINER_NAME = 'daily'
const LANGUAGE_MENU_NAME = 'lang-menu'
const MAX_G2_TEXT_BYTES = 950
const MAX_PAGE_BODY_BYTES = 820
const MAX_PAGE_BODY_LINES = 7
// Line width budget in "narrow character" units. Latin, Cyrillic etc. count
// as 1 unit; Hangul, kana, Han and full-width forms count as 2, because on the
// G2 font they are roughly twice as wide (~18-20 px vs ~10 px, measured with
// @evenrealities/pretext). 50 units keeps a line inside the 572 px text area.
const MAX_LINE_UNITS = 50
const NAVIGATION_COOLDOWN_MS = 650
const BRIDGE_CALL_TIMEOUT_MS = 5000

type DailyJson = {
	date?: string
	title?: string
	body?: string
}

type LanguageCode =
	| 'en'
	| 'fi'
	| 'ru'
	| 'es'
	| 'it'
	| 'fr'
	| 'de'
	| 'nl'
	| 'sv'
	| 'no'
	| 'zh'
	| 'ja'
	| 'ko'
	| 'pt'

const LANGUAGE_CODES: LanguageCode[] = [
	'en',
	'fi',
	'ru',
	'es',
	'it',
	'fr',
	'de',
	'nl',
	'sv',
	'no',
	'zh',
	'ja',
	'ko',
	'pt',
]

// Each language is listed in its own language (endonym), so the menu reads
// the same regardless of the current UI language.
const LANGUAGE_NAMES: Record<LanguageCode, string> = {
	en: 'English',
	fi: 'Suomi',
	ru: 'Русский',
	es: 'Español',
	it: 'Italiano',
	fr: 'Français',
	de: 'Deutsch',
	nl: 'Nederlands',
	sv: 'Svenska',
	no: 'Norsk',
	zh: '中文',
	ja: '日本語',
	ko: '한국어',
	pt: 'Português',
}

// jw.org uses a different URL segment than our code for some languages.
const JW_LANGUAGE_PATHS: Partial<Record<LanguageCode, string>> = {
	zh: 'zh-hans',
}

const UI_TEXT: Record<LanguageCode, {
	appTitle: string
	languageLabel: string
	noDate: string
	noTitle: string
	noContent: string
	page: string
	loading: string
	bridgeWaiting: string
	bridgeReady: string
	pageCreateResult: string
	pageRebuild: string
	pageRebuildAction: string
	textUpdate: string
	success: string
	failed: string
	pageCount: string
	fetchFailed: string
	unknownError: string
	apiError: string
	startFailed: string
	source: string
	cancel: string
}> = {
	en: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Language',
		noDate: 'No date',
		noTitle: 'No title',
		noContent: 'No content',
		page: 'Page',
		loading: 'Loading daily text...',
		bridgeWaiting: 'Waiting for Even App bridge...',
		bridgeReady: 'Even App bridge is ready.',
		pageCreateResult: 'Glasses page creation returned code',
		pageRebuild: 'Glasses page rebuild',
		pageRebuildAction: 'Page rebuild',
		textUpdate: 'Text update to glasses',
		success: 'succeeded',
		failed: 'failed',
		pageCount: 'Total pages',
		fetchFailed: 'Failed to fetch content.',
		unknownError: 'Unknown error',
		apiError: 'API returned error',
		startFailed: 'Application failed to start.',
		source: 'Source: jw.org',
		cancel: 'Cancel',
	},
	fi: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Kieli',
		noDate: 'Ei paivamaaraa',
		noTitle: 'Ei otsikkoa',
		noContent: 'Ei sisaltoa',
		page: 'Sivu',
		loading: 'Haetaan paivan teksti...',
		bridgeWaiting: 'Odotetaan Even App bridgea...',
		bridgeReady: 'Even App bridge valmis.',
		pageCreateResult: 'Lasisivun luonti palautti koodin',
		pageRebuild: 'Lasisivun rebuild',
		pageRebuildAction: 'Sivun rebuild',
		textUpdate: 'Tekstipaivitys laseille',
		success: 'onnistui',
		failed: 'epaonnistui',
		pageCount: 'Sivuja yhteensa',
		fetchFailed: 'Tietojen haku epaonnistui.',
		unknownError: 'Tuntematon virhe',
		apiError: 'API palautti virheen',
		startFailed: 'Sovellus ei kaynnistynyt.',
		source: 'Lahde: jw.org',
		cancel: 'Peruuta',
	},
	ru: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Язык',
		noDate: 'Нет даты',
		noTitle: 'Нет заголовка',
		noContent: 'Нет текста',
		page: 'Страница',
		loading: 'Загрузка ежедневного текста...',
		bridgeWaiting: 'Ожидание Even App bridge...',
		bridgeReady: 'Even App bridge готов.',
		pageCreateResult: 'Создание страницы очков вернуло код',
		pageRebuild: 'Перестройка страницы очков',
		pageRebuildAction: 'Перестройка страницы',
		textUpdate: 'Обновление текста на очках',
		success: 'успешно',
		failed: 'не удалось',
		pageCount: 'Всего страниц',
		fetchFailed: 'Не удалось загрузить текст.',
		unknownError: 'Неизвестная ошибка',
		apiError: 'API вернул ошибку',
		startFailed: 'Не удалось запустить приложение.',
		source: 'Источник: jw.org',
		cancel: 'Отмена',
	},
	es: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Idioma',
		noDate: 'Sin fecha',
		noTitle: 'Sin título',
		noContent: 'Sin contenido',
		page: 'Página',
		loading: 'Cargando el texto diario...',
		bridgeWaiting: 'Esperando el puente de Even App...',
		bridgeReady: 'Puente de Even App listo.',
		pageCreateResult: 'La creación de la página devolvió el código',
		pageRebuild: 'Reconstrucción de la página',
		pageRebuildAction: 'Reconstrucción de página',
		textUpdate: 'Actualización del texto en las gafas',
		success: 'correcta',
		failed: 'falló',
		pageCount: 'Total de páginas',
		fetchFailed: 'No se pudo obtener el contenido.',
		unknownError: 'Error desconocido',
		apiError: 'La API devolvió un error',
		startFailed: 'La aplicación no pudo iniciarse.',
		source: 'Fuente: jw.org',
		cancel: 'Cancelar',
	},
	it: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Lingua',
		noDate: 'Nessuna data',
		noTitle: 'Nessun titolo',
		noContent: 'Nessun contenuto',
		page: 'Pagina',
		loading: 'Caricamento del testo del giorno...',
		bridgeWaiting: 'In attesa del bridge di Even App...',
		bridgeReady: 'Bridge di Even App pronto.',
		pageCreateResult: 'La creazione della pagina ha restituito il codice',
		pageRebuild: 'Ricostruzione della pagina',
		pageRebuildAction: 'Ricostruzione pagina',
		textUpdate: 'Aggiornamento del testo sugli occhiali',
		success: 'riuscito',
		failed: 'non riuscito',
		pageCount: 'Pagine totali',
		fetchFailed: 'Impossibile recuperare il contenuto.',
		unknownError: 'Errore sconosciuto',
		apiError: "L'API ha restituito un errore",
		startFailed: "Avvio dell'applicazione non riuscito.",
		source: 'Fonte: jw.org',
		cancel: 'Annulla',
	},
	fr: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Langue',
		noDate: 'Aucune date',
		noTitle: 'Aucun titre',
		noContent: 'Aucun contenu',
		page: 'Page',
		loading: 'Chargement du texte du jour...',
		bridgeWaiting: 'En attente du pont Even App...',
		bridgeReady: 'Pont Even App prêt.',
		pageCreateResult: 'La création de la page a renvoyé le code',
		pageRebuild: 'Reconstruction de la page',
		pageRebuildAction: 'Reconstruction de page',
		textUpdate: 'Mise à jour du texte sur les lunettes',
		success: 'réussie',
		failed: 'échouée',
		pageCount: 'Nombre de pages',
		fetchFailed: 'Échec de la récupération du contenu.',
		unknownError: 'Erreur inconnue',
		apiError: "L'API a renvoyé une erreur",
		startFailed: "Échec du démarrage de l'application.",
		source: 'Source : jw.org',
		cancel: 'Annuler',
	},
	de: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Sprache',
		noDate: 'Kein Datum',
		noTitle: 'Kein Titel',
		noContent: 'Kein Inhalt',
		page: 'Seite',
		loading: 'Tagestext wird geladen...',
		bridgeWaiting: 'Warten auf die Even-App-Bridge...',
		bridgeReady: 'Even-App-Bridge bereit.',
		pageCreateResult: 'Seitenerstellung lieferte Code',
		pageRebuild: 'Neuaufbau der Seite',
		pageRebuildAction: 'Seiten-Neuaufbau',
		textUpdate: 'Textaktualisierung an die Brille',
		success: 'erfolgreich',
		failed: 'fehlgeschlagen',
		pageCount: 'Seiten insgesamt',
		fetchFailed: 'Inhalt konnte nicht geladen werden.',
		unknownError: 'Unbekannter Fehler',
		apiError: 'API meldete einen Fehler',
		startFailed: 'Anwendung konnte nicht gestartet werden.',
		source: 'Quelle: jw.org',
		cancel: 'Abbrechen',
	},
	nl: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Taal',
		noDate: 'Geen datum',
		noTitle: 'Geen titel',
		noContent: 'Geen inhoud',
		page: 'Pagina',
		loading: 'Dagtekst wordt geladen...',
		bridgeWaiting: 'Wachten op de Even App-bridge...',
		bridgeReady: 'Even App-bridge is klaar.',
		pageCreateResult: 'Pagina-aanmaak gaf code',
		pageRebuild: 'Pagina opnieuw opgebouwd',
		pageRebuildAction: 'Pagina opnieuw opbouwen',
		textUpdate: 'Tekstupdate naar de bril',
		success: 'geslaagd',
		failed: 'mislukt',
		pageCount: "Totaal pagina's",
		fetchFailed: 'Kan de inhoud niet ophalen.',
		unknownError: 'Onbekende fout',
		apiError: 'API gaf een fout',
		startFailed: 'De applicatie kon niet starten.',
		source: 'Bron: jw.org',
		cancel: 'Annuleren',
	},
	sv: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Språk',
		noDate: 'Inget datum',
		noTitle: 'Ingen titel',
		noContent: 'Inget innehåll',
		page: 'Sida',
		loading: 'Läser in dagens text...',
		bridgeWaiting: 'Väntar på Even App-bryggan...',
		bridgeReady: 'Even App-bryggan är redo.',
		pageCreateResult: 'Sidskapandet returnerade kod',
		pageRebuild: 'Ombyggnad av sidan',
		pageRebuildAction: 'Sidombyggnad',
		textUpdate: 'Textuppdatering till glasögonen',
		success: 'lyckades',
		failed: 'misslyckades',
		pageCount: 'Antal sidor',
		fetchFailed: 'Det gick inte att hämta innehållet.',
		unknownError: 'Okänt fel',
		apiError: 'API:et returnerade ett fel',
		startFailed: 'Programmet kunde inte startas.',
		source: 'Källa: jw.org',
		cancel: 'Avbryt',
	},
	no: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Språk',
		noDate: 'Ingen dato',
		noTitle: 'Ingen tittel',
		noContent: 'Ikke noe innhold',
		page: 'Side',
		loading: 'Laster dagens tekst...',
		bridgeWaiting: 'Venter på Even App-broen...',
		bridgeReady: 'Even App-broen er klar.',
		pageCreateResult: 'Sideopprettelsen returnerte kode',
		pageRebuild: 'Gjenoppbygging av siden',
		pageRebuildAction: 'Sidegjenoppbygging',
		textUpdate: 'Tekstoppdatering til brillene',
		success: 'vellykket',
		failed: 'mislyktes',
		pageCount: 'Antall sider',
		fetchFailed: 'Kunne ikke hente innholdet.',
		unknownError: 'Ukjent feil',
		apiError: 'API-et returnerte en feil',
		startFailed: 'Programmet kunne ikke starte.',
		source: 'Kilde: jw.org',
		cancel: 'Avbryt',
	},
	zh: {
		appTitle: 'JW Daily Text',
		languageLabel: '语言',
		noDate: '无日期',
		noTitle: '无标题',
		noContent: '无内容',
		page: '页',
		loading: '正在加载每日经文...',
		bridgeWaiting: '正在等待 Even App 桥接...',
		bridgeReady: 'Even App 桥接已就绪。',
		pageCreateResult: '眼镜页面创建返回代码',
		pageRebuild: '眼镜页面重建',
		pageRebuildAction: '页面重建',
		textUpdate: '眼镜文本更新',
		success: '成功',
		failed: '失败',
		pageCount: '总页数',
		fetchFailed: '无法获取内容。',
		unknownError: '未知错误',
		apiError: 'API 返回错误',
		startFailed: '应用启动失败。',
		source: '来源：jw.org',
		cancel: '取消',
	},
	ja: {
		appTitle: 'JW Daily Text',
		languageLabel: '言語',
		noDate: '日付なし',
		noTitle: 'タイトルなし',
		noContent: '内容なし',
		page: 'ページ',
		loading: '毎日の聖句を読み込んでいます...',
		bridgeWaiting: 'Even App ブリッジを待っています...',
		bridgeReady: 'Even App ブリッジの準備ができました。',
		pageCreateResult: 'ページ作成の戻りコード',
		pageRebuild: 'ページの再構築',
		pageRebuildAction: 'ページ再構築',
		textUpdate: 'メガネへのテキスト更新',
		success: '成功',
		failed: '失敗',
		pageCount: '総ページ数',
		fetchFailed: 'コンテンツを取得できませんでした。',
		unknownError: '不明なエラー',
		apiError: 'API がエラーを返しました',
		startFailed: 'アプリを起動できませんでした。',
		source: '出典: jw.org',
		cancel: 'キャンセル',
	},
	ko: {
		appTitle: 'JW Daily Text',
		languageLabel: '언어',
		noDate: '날짜 없음',
		noTitle: '제목 없음',
		noContent: '내용 없음',
		page: '페이지',
		loading: '일일 성구를 불러오는 중...',
		bridgeWaiting: 'Even App 브리지를 기다리는 중...',
		bridgeReady: 'Even App 브리지가 준비되었습니다.',
		pageCreateResult: '페이지 생성 반환 코드',
		pageRebuild: '페이지 재구성',
		pageRebuildAction: '페이지 재구성',
		textUpdate: '안경 텍스트 업데이트',
		success: '성공',
		failed: '실패',
		pageCount: '총 페이지 수',
		fetchFailed: '내용을 가져올 수 없습니다.',
		unknownError: '알 수 없는 오류',
		apiError: 'API가 오류를 반환했습니다',
		startFailed: '앱을 시작할 수 없습니다.',
		source: '출처: jw.org',
		cancel: '취소',
	},
	pt: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Idioma',
		noDate: 'Sem data',
		noTitle: 'Sem título',
		noContent: 'Sem conteúdo',
		page: 'Página',
		loading: 'Carregando o texto do dia...',
		bridgeWaiting: 'Aguardando a ponte do Even App...',
		bridgeReady: 'Ponte do Even App pronta.',
		pageCreateResult: 'A criação da página retornou o código',
		pageRebuild: 'Reconstrução da página',
		pageRebuildAction: 'Reconstrução de página',
		textUpdate: 'Atualização do texto nos óculos',
		success: 'concluída',
		failed: 'falhou',
		pageCount: 'Total de páginas',
		fetchFailed: 'Não foi possível obter o conteúdo.',
		unknownError: 'Erro desconhecido',
		apiError: 'A API retornou um erro',
		startFailed: 'Falha ao iniciar o aplicativo.',
		source: 'Fonte: jw.org',
		cancel: 'Cancelar',
	},
}

let currentLanguage: LanguageCode = 'en'
const preview = document.querySelector<HTMLPreElement>('#preview')
const languageSelect = document.querySelector<HTMLSelectElement>('#language')
const appTitle = document.querySelector<HTMLHeadingElement>('#app-title')
const languageLabel = document.querySelector<HTMLSpanElement>('#language-label')
const sourceLink = document.querySelector<HTMLAnchorElement>('#source-link')
const appVersion = document.querySelector<HTMLSpanElement>('#app-version')
const appVersionTop = document.querySelector<HTMLDivElement>('#app-version-top')

let bridgeInstance: Awaited<ReturnType<typeof waitForEvenAppBridge>> | null = null
let glassesPageCreated = false
let glassesPageCreation: Promise<void> | null = null
let glassesContentShown = false
let unsubscribeEvenHubEvent: (() => void) | null = null
let activeLoadId = 0
let activeFetchController: AbortController | null = null

function isLanguageCode(value: string | null): value is LanguageCode {
	return value !== null && (LANGUAGE_CODES as string[]).includes(value)
}

function getStoredLanguage(): LanguageCode {
	const storedLanguage =
		window.localStorage.getItem(LANGUAGE_STORAGE_KEY) ??
		window.localStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY)

	return isLanguageCode(storedLanguage) ? storedLanguage : 'en'
}

async function getBridge() {
	if (bridgeInstance) {
		return bridgeInstance
	}

	const bridge = await waitForEvenAppBridge()
	bridgeInstance = bridge
	return bridge
}

// A single flaky BLE hop can hang a bridge call for ~30s, which would leave
// the navigation lock stuck. Resolve with a failure value instead of hanging.
async function withBridgeTimeout<T>(
	promise: Promise<T>,
	label: string,
	timeoutResult: T,
) {
	let timer: number | undefined

	const timeout = new Promise<T>((resolve) => {
		timer = window.setTimeout(() => {
			console.warn(`${label} timed out after ${BRIDGE_CALL_TIMEOUT_MS} ms`)
			resolve(timeoutResult)
		}, BRIDGE_CALL_TIMEOUT_MS)
	})

	try {
		return await Promise.race([promise, timeout])
	} finally {
		window.clearTimeout(timer)
	}
}

async function getPersistedLanguage() {
	const localLanguage = getStoredLanguage()

	try {
		const bridge = await getBridge()

		for (let attempt = 0; attempt < 5; attempt += 1) {
			const bridgeLanguage =
				(await withBridgeTimeout(
					bridge.getLocalStorage(LANGUAGE_STORAGE_KEY),
					'getLocalStorage',
					'',
				)) ||
				(await withBridgeTimeout(
					bridge.getLocalStorage(LEGACY_LANGUAGE_STORAGE_KEY),
					'getLocalStorage',
					'',
				))

			if (isLanguageCode(bridgeLanguage)) {
				window.localStorage.setItem(LANGUAGE_STORAGE_KEY, bridgeLanguage)
				window.localStorage.setItem(LEGACY_LANGUAGE_STORAGE_KEY, bridgeLanguage)
				return bridgeLanguage
			}

			await new Promise((resolve) => window.setTimeout(resolve, 150))
		}
	} catch (error) {
		console.warn('Could not read Even App language storage:', error)
	}

	return localLanguage
}

async function storeLanguage(language: LanguageCode) {
	window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
	window.localStorage.setItem(LEGACY_LANGUAGE_STORAGE_KEY, language)

	try {
		const bridge = await getBridge()
		// Bridge calls share one BLE link — run them sequentially, never in parallel.
		await withBridgeTimeout(
			bridge.setLocalStorage(LANGUAGE_STORAGE_KEY, language),
			'setLocalStorage',
			false,
		)
		await withBridgeTimeout(
			bridge.setLocalStorage(LEGACY_LANGUAGE_STORAGE_KEY, language),
			'setLocalStorage',
			false,
		)
	} catch (error) {
		console.warn('Could not persist language in Even App storage:', error)
	}
}

async function storeTimeZone() {
	const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

	if (!timeZone) {
		return
	}

	try {
		const bridge = await getBridge()
		await withBridgeTimeout(
			bridge.setLocalStorage(TIME_ZONE_STORAGE_KEY, timeZone),
			'setLocalStorage',
			false,
		)
	} catch (error) {
		console.warn('Could not persist time zone in Even App storage:', error)
	}
}

// Build the date from local time parts, NOT toISOString() — that would give
// the UTC date and reintroduce the wrong-day-in-other-timezones bug.
function getLocalDateString() {
	const now = new Date()
	const year = now.getFullYear()
	const month = String(now.getMonth() + 1).padStart(2, '0')
	const day = String(now.getDate()).padStart(2, '0')

	return `${year}-${month}-${day}`
}

function getApiUrl(language: LanguageCode) {
	return `${API_URL}?lang=${encodeURIComponent(language)}&date=${getLocalDateString()}`
}

function t(language: LanguageCode = currentLanguage) {
	return UI_TEXT[language]
}

function updateUiLanguage(language: LanguageCode) {
	currentLanguage = language
	document.documentElement.lang = language
	document.title = t(language).appTitle

	if (appTitle) {
		appTitle.textContent = t(language).appTitle
	}

	if (languageLabel) {
		languageLabel.textContent = t(language).languageLabel
	}

	if (languageSelect) {
		languageSelect.value = language
	}

	if (sourceLink) {
		sourceLink.textContent = t(language).source
		sourceLink.href = `https://www.jw.org/${JW_LANGUAGE_PATHS[language] ?? language}/`
	}

	if (appVersion) {
		appVersion.textContent = `v${APP_VERSION}`
	}

	if (appVersionTop) {
		appVersionTop.textContent = `v${APP_VERSION}`
	}
}

function showPreview(text: string) {
	if (preview) {
		preview.textContent = text
	}
}

function appendPreviewLine(text: string) {
	if (preview) {
		preview.textContent = `${preview.textContent ?? ''}\n${text}`
	}
}

function normalizeValue(value: unknown, fallback: string) {
	return typeof value === 'string' && value.trim().length > 0
		? value.trim()
		: fallback
}

function truncateUtf8(text: string, maxBytes: number) {
	const encoder = new TextEncoder()

	if (encoder.encode(text).length <= maxBytes) {
		return text
	}

	let result = ''

	for (const character of text) {
		const candidate = `${result}${character}`

		if (encoder.encode(`${candidate}...`).length > maxBytes) {
			return `${result.trimEnd()}...`
		}

		result = candidate
	}

	return result
}

function formatDailyText(data: DailyJson, language: LanguageCode) {
	const date = normalizeValue(data.date, t(language).noDate)
	const title = normalizeValue(data.title, t(language).noTitle)
	const body = normalizeValue(data.body, t(language).noContent)

	return `${date}\n\n${title}\n\n${body}`
}

function byteLength(text: string) {
	return new TextEncoder().encode(text).length
}

function splitLongToken(token: string, maxBytes: number) {
	const chunks: string[] = []
	let chunk = ''

	for (const character of token) {
		const candidate = `${chunk}${character}`

		if (byteLength(candidate) > maxBytes && chunk.length > 0) {
			chunks.push(chunk)
			chunk = character
		} else {
			chunk = candidate
		}
	}

	if (chunk.length > 0) {
		chunks.push(chunk)
	}

	return chunks
}

function isWideCharacter(codePoint: number) {
	return (
		(codePoint >= 0x1100 && codePoint <= 0x11ff) || // Hangul Jamo
		(codePoint >= 0x2e80 && codePoint <= 0x303f) || // CJK radicals, symbols, punctuation
		(codePoint >= 0x3040 && codePoint <= 0x33ff) || // Kana, compatibility Jamo, CJK compat
		(codePoint >= 0x3400 && codePoint <= 0x4dbf) || // CJK extension A
		(codePoint >= 0x4e00 && codePoint <= 0x9fff) || // CJK unified ideographs
		(codePoint >= 0xa960 && codePoint <= 0xa97f) || // Hangul Jamo extended A
		(codePoint >= 0xac00 && codePoint <= 0xd7ff) || // Hangul syllables + Jamo extended B
		(codePoint >= 0xf900 && codePoint <= 0xfaff) || // CJK compatibility ideographs
		(codePoint >= 0xfe30 && codePoint <= 0xfe4f) || // CJK compatibility forms
		(codePoint >= 0xff00 && codePoint <= 0xff60) || // Full-width forms
		(codePoint >= 0xffe0 && codePoint <= 0xffe6) ||
		codePoint >= 0x20000 // CJK extensions B+
	)
}

function displayUnits(text: string) {
	let units = 0

	for (const character of text) {
		units += isWideCharacter(character.codePointAt(0) ?? 0) ? 2 : 1
	}

	return units
}

function splitByUnits(word: string, maxUnits: number) {
	const chunks: string[] = []
	let chunk = ''
	let chunkUnits = 0

	for (const character of word) {
		const units = isWideCharacter(character.codePointAt(0) ?? 0) ? 2 : 1

		if (chunkUnits + units > maxUnits && chunk.length > 0) {
			chunks.push(chunk)
			chunk = ''
			chunkUnits = 0
		}

		chunk += character
		chunkUnits += units
	}

	if (chunk.length > 0) {
		chunks.push(chunk)
	}

	return chunks
}

function wrapParagraph(paragraph: string) {
	const lines: string[] = []
	let currentLine = ''

	for (const word of paragraph.split(/\s+/)) {
		if (word.length === 0) {
			continue
		}

		if (displayUnits(word) > MAX_LINE_UNITS) {
			// Chinese and Japanese have no spaces, so a whole sentence arrives
			// as one "word". Fill the current line first, then continue in
			// width-sized chunks.
			const prefix = currentLine.length > 0 ? `${currentLine} ` : ''
			const chunks = splitByUnits(`${prefix}${word}`, MAX_LINE_UNITS)
			lines.push(...chunks.slice(0, -1))
			currentLine = chunks[chunks.length - 1] ?? ''
			continue
		}

		const candidate =
			currentLine.length === 0 ? word : `${currentLine} ${word}`

		if (displayUnits(candidate) <= MAX_LINE_UNITS) {
			currentLine = candidate
		} else {
			lines.push(currentLine)
			currentLine = word
		}
	}

	if (currentLine.length > 0) {
		lines.push(currentLine)
	}

	return lines
}

function wrapText(text: string) {
	const lines: string[] = []
	const paragraphs = text.split(/\n{2,}/)

	paragraphs.forEach((paragraph, paragraphIndex) => {
		if (paragraphIndex > 0) {
			lines.push('')
		}

		lines.push(...wrapParagraph(paragraph))
	})

	return lines
}

function splitIntoPageBodies(text: string, language: LanguageCode) {
	const pages: string[] = []
	let currentLines: string[] = []

	const pushCurrentPage = () => {
		const page = currentLines.join('\n').trim()

		if (page.length > 0) {
			pages.push(page)
		}

		currentLines = []
	}

	for (const line of wrapText(text)) {
		const candidateLines = [...currentLines, line]
		const candidate = candidateLines.join('\n')

		if (
			candidateLines.length <= MAX_PAGE_BODY_LINES &&
			byteLength(candidate) <= MAX_PAGE_BODY_BYTES
		) {
			currentLines = candidateLines
			continue
		}

		pushCurrentPage()

		if (byteLength(line) <= MAX_PAGE_BODY_BYTES) {
			currentLines = [line]
			continue
		}

		pages.push(...splitLongToken(line, MAX_PAGE_BODY_BYTES))
	}

	pushCurrentPage()

	return pages.length > 0 ? pages : [t(language).noContent]
}

function paginateText(text: string, language: LanguageCode) {
	const bodies = splitIntoPageBodies(text, language)
	const lastBody = bodies[bodies.length - 1]
	const lastBodyWithSource = `${lastBody}\n\n${t(language).source}`

	if (
		wrapText(lastBodyWithSource).length <= MAX_PAGE_BODY_LINES &&
		byteLength(lastBodyWithSource) <= MAX_PAGE_BODY_BYTES
	) {
		bodies[bodies.length - 1] = lastBodyWithSource
	} else {
		bodies.push(t(language).source)
	}

	return bodies.map((body, index) =>
		truncateUtf8(
			`${t(language).page} ${index + 1}/${bodies.length}  v${APP_VERSION}\n\n${body}`,
			MAX_G2_TEXT_BYTES,
		),
	)
}

async function fetchDailyText(language: LanguageCode, signal?: AbortSignal) {
	const response = await fetch(getApiUrl(language), {
		method: 'GET',
		signal,
		headers: {
			Accept: 'application/json',
		},
	})

	if (!response.ok) {
		throw new Error(`${t(language).apiError} ${response.status}`)
	}

	const data = (await response.json()) as DailyJson
	return formatDailyText(data, language)
}

function createMainTextContainer(content: string) {
	return new TextContainerProperty({
		xPosition: 0,
		yPosition: 0,
		width: 576,
		height: 288,
		borderWidth: 0,
		borderColor: 5,
		paddingLength: 2,
		containerID: CONTAINER_ID,
		containerName: CONTAINER_NAME,
		content,
		isEventCapture: 1,
	})
}

function getLanguageMenuItems(language: LanguageCode) {
	return [
		...LANGUAGE_CODES.map((code) => LANGUAGE_NAMES[code]),
		t(language).cancel,
	]
}

function createLanguageMenuContainer(language: LanguageCode) {
	const itemNames = getLanguageMenuItems(language)

	return new ListContainerProperty({
		xPosition: 0,
		yPosition: 0,
		width: 576,
		height: 288,
		borderWidth: 0,
		borderColor: 5,
		paddingLength: 2,
		containerID: CONTAINER_ID,
		containerName: LANGUAGE_MENU_NAME,
		itemContainer: new ListItemContainerProperty({
			itemCount: itemNames.length,
			itemWidth: 0,
			isItemSelectBorderEn: 1,
			itemName: itemNames,
		}),
		isEventCapture: 1,
	})
}

async function createTextPage(initialContent: string) {
	const bridge = await getBridge()

	if (glassesPageCreated) {
		await rebuildGlassesPage(bridge, initialContent)
		return bridge
	}

	if (glassesPageCreation) {
		// Page creation is already in flight (the loading prompt) — wait for
		// it to finish, then replace its content instead of creating twice.
		await glassesPageCreation
		await rebuildGlassesPage(bridge, initialContent)
		return bridge
	}

	glassesPageCreation = createInitialGlassesPage(bridge, initialContent)

	try {
		await glassesPageCreation
	} finally {
		glassesPageCreation = null
	}

	return bridge
}

async function createInitialGlassesPage(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	initialContent: string,
) {
	appendPreviewLine(t().bridgeWaiting)
	appendPreviewLine(t().bridgeReady)

	const mainText = createMainTextContainer(initialContent)

	const result = await withBridgeTimeout(
		bridge.createStartUpPageContainer(
			new CreateStartUpPageContainer({
				containerTotalNum: 1,
				textObject: [mainText],
			}),
		),
		'createStartUpPageContainer',
		StartUpPageCreateResult.invalid,
	)

	appendPreviewLine(`${t().pageCreateResult}: ${result}`)

	if (result !== 0) {
		const rebuilt = await withBridgeTimeout(
			bridge.rebuildPageContainer(
				new RebuildPageContainer({
					containerTotalNum: 1,
					textObject: [createMainTextContainer(initialContent)],
				}),
			),
			'rebuildPageContainer',
			false,
		)

		appendPreviewLine(
			`${t().pageRebuild}: ${rebuilt ? t().success : t().failed}`,
		)

		glassesPageCreated = rebuilt
	} else {
		glassesPageCreated = true
	}
}

async function updateGlassesText(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	content: string,
) {
	// contentOffset: 0, contentLength: 0 means full content replacement.
	const success = await withBridgeTimeout(
		bridge.textContainerUpgrade(
			new TextContainerUpgrade({
				containerID: CONTAINER_ID,
				containerName: CONTAINER_NAME,
				contentOffset: 0,
				contentLength: 0,
				content,
			}),
		),
		'textContainerUpgrade',
		false,
	)

	appendPreviewLine(`${t().textUpdate}: ${success ? t().success : t().failed}`)
}

async function rebuildGlassesPage(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	content: string,
) {
	const rebuilt = await withBridgeTimeout(
		bridge.rebuildPageContainer(
			new RebuildPageContainer({
				containerTotalNum: 1,
				textObject: [createMainTextContainer(content)],
			}),
		),
		'rebuildPageContainer',
		false,
	)

	appendPreviewLine(`${t().pageRebuildAction}: ${rebuilt ? t().success : t().failed}`)

	if (!rebuilt) {
		await updateGlassesText(bridge, content)
	}
}

async function rebuildLanguageMenuPage(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	language: LanguageCode,
) {
	const rebuilt = await withBridgeTimeout(
		bridge.rebuildPageContainer(
			new RebuildPageContainer({
				containerTotalNum: 1,
				listObject: [createLanguageMenuContainer(language)],
			}),
		),
		'rebuildPageContainer',
		false,
	)

	appendPreviewLine(`${t().pageRebuildAction}: ${rebuilt ? t().success : t().failed}`)
}

function getEventType(event: unknown) {
	const eventRecord = event as {
		eventType?: unknown
		Event_Type?: unknown
		textEvent?: { eventType?: unknown }
		sysEvent?: { eventType?: unknown }
		listEvent?: { eventType?: unknown }
		jsonData?: Record<string, unknown>
	}

	return (
		eventRecord.eventType ??
		eventRecord.Event_Type ??
		eventRecord.textEvent?.eventType ??
		eventRecord.sysEvent?.eventType ??
		eventRecord.listEvent?.eventType ??
		eventRecord.jsonData?.eventType ??
		eventRecord.jsonData?.Event_Type ??
		findEventType(event)
	)
}

function findEventType(value: unknown): unknown {
	if (Array.isArray(value)) {
		for (const item of value) {
			const found = findEventType(item)

			if (found !== undefined) {
				return found
			}
		}

		return undefined
	}

	if (value === null || typeof value !== 'object') {
		return undefined
	}

	const record = value as Record<string, unknown>

	for (const [key, childValue] of Object.entries(record)) {
		const normalizedKey = key.replace(/_/g, '').toLowerCase()

		if (normalizedKey === 'eventtype') {
			return childValue
		}
	}

	for (const childValue of Object.values(record)) {
		const found = findEventType(childValue)

		if (found !== undefined) {
			return found
		}
	}

	return undefined
}

function normalizeEventKey(key: string) {
	return key.replace(/_/g, '').toLowerCase()
}

function findEventValue(value: unknown, wantedKey: string): unknown {
	if (Array.isArray(value)) {
		for (const item of value) {
			const found = findEventValue(item, wantedKey)

			if (found !== undefined) {
				return found
			}
		}

		return undefined
	}

	if (value === null || typeof value !== 'object') {
		return undefined
	}

	const record = value as Record<string, unknown>
	const normalizedWantedKey = normalizeEventKey(wantedKey)

	for (const [key, childValue] of Object.entries(record)) {
		if (normalizeEventKey(key) === normalizedWantedKey) {
			return childValue
		}
	}

	for (const childValue of Object.values(record)) {
		const found = findEventValue(childValue, wantedKey)

		if (found !== undefined) {
			return found
		}
	}

	return undefined
}

function isEventType(eventType: unknown, expected: OsEventTypeList) {
	if (eventType === expected) {
		return true
	}

	if (typeof eventType === 'number') {
		return eventType === expected
	}

	if (typeof eventType !== 'string') {
		return false
	}

	const normalized = eventType.trim().toUpperCase()
	const numericEventType = Number(normalized)

	if (Number.isFinite(numericEventType)) {
		return numericEventType === expected
	}

	switch (expected) {
		case OsEventTypeList.CLICK_EVENT:
			return (
				normalized === 'CLICK' ||
				normalized === 'CLICK_EVENT' ||
				normalized === 'SINGLE_CLICK' ||
				normalized === 'SINGLE_CLICK_EVENT' ||
				normalized === 'TAP' ||
				normalized === 'TAP_EVENT'
			)
		case OsEventTypeList.DOUBLE_CLICK_EVENT:
			return (
				normalized === 'DOUBLE_CLICK' ||
				normalized === 'DOUBLE_CLICK_EVENT'
			)
		case OsEventTypeList.SCROLL_TOP_EVENT:
			return normalized === 'SCROLL_TOP' || normalized === 'SCROLL_TOP_EVENT'
		case OsEventTypeList.SCROLL_BOTTOM_EVENT:
			return (
				normalized === 'SCROLL_BOTTOM' ||
				normalized === 'SCROLL_BOTTOM_EVENT'
			)
		case OsEventTypeList.FOREGROUND_ENTER_EVENT:
			return (
				normalized === 'FOREGROUND_ENTER' ||
				normalized === 'FOREGROUND_ENTER_EVENT'
			)
		default:
			return false
	}
}

function getRawEventKind(event: unknown) {
	const eventRecord = event as {
		textEvent?: unknown
		listEvent?: unknown
		sysEvent?: unknown
		jsonData?: Record<string, unknown>
	}

	const rawType = String(eventRecord.jsonData?.type ?? '').toLowerCase()

	if (eventRecord.textEvent !== undefined || rawType === 'textevent' || rawType === 'text_event') {
		return 'text'
	}

	if (eventRecord.listEvent !== undefined || rawType === 'listevent' || rawType === 'list_event') {
		return 'list'
	}

	if (eventRecord.sysEvent !== undefined || rawType === 'sysevent' || rawType === 'sys_event') {
		return 'system'
	}

	return 'unknown'
}

function isUntypedInteraction(event: unknown, eventType: unknown) {
	return (
		(eventType === undefined || eventType === null) &&
		getRawEventKind(event) !== 'unknown'
	)
}

type GlassesView = 'text' | 'language-menu'
type GlassesCommand =
	| 'open-language-menu'
	| 'select-language'
	| 'exit'
	| 'page-forward'
	| 'page-back'
	| 'refresh'
	| 'none'

function isLifecycleEvent(eventType: unknown) {
	return (
		isEventType(eventType, OsEventTypeList.FOREGROUND_ENTER_EVENT) ||
		isEventType(eventType, OsEventTypeList.FOREGROUND_EXIT_EVENT) ||
		isEventType(eventType, OsEventTypeList.SYSTEM_EXIT_EVENT) ||
		isEventType(eventType, OsEventTypeList.ABNORMAL_EXIT_EVENT)
	)
}

function isTapEvent(event: unknown, eventType: unknown) {
	return (
		isEventType(eventType, OsEventTypeList.CLICK_EVENT) ||
		isUntypedInteraction(event, eventType)
	)
}

function getGlassesCommand(event: unknown, view: GlassesView): GlassesCommand {
	const eventType = getEventType(event)

	if (isEventType(eventType, OsEventTypeList.DOUBLE_CLICK_EVENT)) {
		return 'exit'
	}

	// Returning from background: the glasses page must be re-rendered.
	if (isEventType(eventType, OsEventTypeList.FOREGROUND_ENTER_EVENT)) {
		return 'refresh'
	}

	if (isLifecycleEvent(eventType)) {
		return 'none'
	}

	if (view === 'language-menu') {
		return isTapEvent(event, eventType)
			? 'select-language'
			: 'none'
	}

	if (isEventType(eventType, OsEventTypeList.SCROLL_BOTTOM_EVENT)) {
		return 'page-forward'
	}

	if (isEventType(eventType, OsEventTypeList.SCROLL_TOP_EVENT)) {
		return 'page-back'
	}

	if (isTapEvent(event, eventType)) {
		return 'open-language-menu'
	}

	return 'none'
}

type LanguageMenuSelection = LanguageCode | 'cancel'

function getLanguageMenuSelection(event: unknown): LanguageMenuSelection {
	const eventRecord = event as {
		listEvent?: {
			currentSelectItemIndex?: unknown
			currentSelectItemName?: unknown
		}
		jsonData?: Record<string, unknown>
	}

	const selectedName =
		eventRecord.listEvent?.currentSelectItemName ??
		eventRecord.jsonData?.currentSelectItemName ??
		eventRecord.jsonData?.CurrentSelect_ItemName ??
		findEventValue(event, 'currentSelectItemName')

	if (typeof selectedName === 'string') {
		const normalizedSelectedName = selectedName.trim().toLowerCase()
		const selectedCode = LANGUAGE_CODES.find(
			(code) => (
				LANGUAGE_NAMES[code].trim().toLowerCase() === normalizedSelectedName
			),
		)

		if (selectedCode) {
			return selectedCode
		}

		const isCancelName = LANGUAGE_CODES.some(
			(code) => (
				UI_TEXT[code].cancel.trim().toLowerCase() === normalizedSelectedName
			),
		)

		if (isCancelName) {
			return 'cancel'
		}
	}

	const rawIndex =
		eventRecord.listEvent?.currentSelectItemIndex ??
		eventRecord.jsonData?.currentSelectItemIndex ??
		eventRecord.jsonData?.CurrentSelect_ItemIndex ??
		findEventValue(event, 'currentSelectItemIndex')
	const numericIndex = Number(rawIndex)

	// Protobuf omits zero values, so a missing index means the first item.
	if (!Number.isFinite(numericIndex)) {
		return LANGUAGE_CODES[0]
	}

	if (numericIndex >= 0 && numericIndex < LANGUAGE_CODES.length) {
		return LANGUAGE_CODES[numericIndex]
	}

	// The last menu item (and anything out of range) is the cancel button.
	return 'cancel'
}

function getLoadingText(language: LanguageCode) {
	return `${t(language).loading} (${LANGUAGE_NAMES[language]})`
}

// Show a loading prompt on the glasses as soon as the bridge is ready, so the
// screen is never blank while persisted language and content are being fetched.
async function showGlassesLoading(loadingText: string) {
	try {
		await getBridge()

		if (glassesContentShown || glassesPageCreated) {
			return
		}

		await createTextPage(loadingText)
	} catch (error) {
		console.warn('Could not show loading text on glasses:', error)
	}
}

async function setupPagination(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	pages: string[],
	language: LanguageCode,
) {
	let pageIndex = 0
	let currentView: GlassesView = 'text'
	let isNavigating = false
	let navigationLockedUntil = 0

	if (unsubscribeEvenHubEvent) {
		unsubscribeEvenHubEvent()
		unsubscribeEvenHubEvent = null
	}

	const showPage = async (nextPageIndex: number) => {
		const boundedIndex = Math.max(0, Math.min(nextPageIndex, pages.length - 1))

		if (boundedIndex === pageIndex) {
			return
		}

		pageIndex = boundedIndex
		currentView = 'text'
		showPreview(pages[pageIndex])
		await rebuildGlassesPage(bridge, pages[pageIndex])
	}

	const runCommand = async (command: GlassesCommand, event: unknown) => {
		if (isNavigating) {
			return
		}

		isNavigating = true
		navigationLockedUntil = Date.now() + NAVIGATION_COOLDOWN_MS

		try {
			if (command === 'exit') {
				await withBridgeTimeout(
					bridge.shutDownPageContainer(1),
					'shutDownPageContainer',
					false,
				)
				return
			}

			if (command === 'refresh') {
				if (currentView === 'language-menu') {
					await rebuildLanguageMenuPage(bridge, language)
				} else {
					showPreview(pages[pageIndex])
					await rebuildGlassesPage(bridge, pages[pageIndex])
				}

				return
			}

			if (command === 'open-language-menu') {
				currentView = 'language-menu'
				showPreview(getLanguageMenuItems(language).join('\n'))
				await rebuildLanguageMenuPage(bridge, language)
				return
			}

			if (command === 'select-language') {
				const selection = getLanguageMenuSelection(event)

				if (selection === 'cancel') {
					currentView = 'text'
					showPreview(pages[pageIndex])
					await rebuildGlassesPage(bridge, pages[pageIndex])
					return
				}

				const loadingText = getLoadingText(selection)
				currentView = 'text'
				showPreview(loadingText)
				await rebuildGlassesPage(bridge, loadingText)
				void loadDaily(selection, true)
				return
			}

			if (command === 'page-back') {
				await showPage(pageIndex - 1)
				return
			}

			if (command === 'page-forward') {
				await showPage(pageIndex + 1)
			}
		} finally {
			isNavigating = false
			navigationLockedUntil = Date.now() + NAVIGATION_COOLDOWN_MS
		}
	}

	unsubscribeEvenHubEvent = bridge.onEvenHubEvent((event) => {
		const now = Date.now()
		const command = getGlassesCommand(event, currentView)

		console.log(
			'EvenHub event:',
			event,
			'kind:',
			getRawEventKind(event),
			'view:',
			currentView,
			'command:',
			command,
		)

		if (
			command === 'none' ||
			isNavigating ||
			(command !== 'select-language' &&
				command !== 'refresh' &&
				now < navigationLockedUntil)
		) {
			return
		}

		void runCommand(command, event)
	})

	appendPreviewLine(`${t().pageCount}: ${pages.length}`)
}

async function loadDaily(language: LanguageCode, shouldPersistLanguage = true) {
	const loadId = activeLoadId + 1
	activeLoadId = loadId
	activeFetchController?.abort()
	const fetchController = new AbortController()
	activeFetchController = fetchController

	updateUiLanguage(language)
	const loadingText = getLoadingText(language)
	showPreview(loadingText)

	if (shouldPersistLanguage) {
		await storeLanguage(language)
	}

	try {
		const dailyText = await fetchDailyText(language, fetchController.signal)

		if (loadId !== activeLoadId) {
			return
		}

		const pages = paginateText(dailyText, language)
		showPreview(pages[0])
		glassesContentShown = true
		const bridge = await createTextPage(pages[0])

		if (loadId !== activeLoadId) {
			return
		}

		await setupPagination(bridge, pages, language)
	} catch (error) {
		if (error instanceof DOMException && error.name === 'AbortError') {
			return
		}

		if (loadId !== activeLoadId) {
			return
		}

		const message =
			error instanceof Error ? error.message : t(language).unknownError
		const errorText = `${t(language).fetchFailed}\n\n${message}`
		const pages = paginateText(errorText, language)
		showPreview(pages[0])
		glassesContentShown = true
		const bridge = await createTextPage(pages[0])

		if (loadId !== activeLoadId) {
			return
		}

		await setupPagination(bridge, pages, language)
	}
}

async function main() {
	if (languageSelect) {
		for (const code of LANGUAGE_CODES) {
			const option = document.createElement('option')
			option.value = code
			option.textContent = LANGUAGE_NAMES[code]
			languageSelect.append(option)
		}
	}

	const initialLanguage = getStoredLanguage()
	updateUiLanguage(initialLanguage)
	void showGlassesLoading(getLoadingText(initialLanguage))

	const selectedLanguage = await getPersistedLanguage()
	updateUiLanguage(selectedLanguage)

	if (languageSelect) {
		languageSelect.value = selectedLanguage
		languageSelect.addEventListener('change', () => {
			if (isLanguageCode(languageSelect.value)) {
				void loadDaily(languageSelect.value, true)
			}
		})
	}

	await loadDaily(selectedLanguage, false)
	await storeTimeZone()
}

main().catch((error) => {
	const message = error instanceof Error ? error.message : String(error)
	showPreview(`${t().startFailed}\n\n${message}`)
})
