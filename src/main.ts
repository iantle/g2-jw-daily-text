import {
	CreateStartUpPageContainer,
	OsEventTypeList,
	RebuildPageContainer,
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
const APP_VERSION = '0.1.10'
const CONTAINER_ID = 1
const CONTAINER_NAME = 'daily'
const MAX_G2_TEXT_BYTES = 950
const MAX_PAGE_BODY_BYTES = 820
const MAX_PAGE_BODY_LINES = 7
const MAX_LINE_CHARS = 50
const NAVIGATION_COOLDOWN_MS = 650
const TAP_COMMIT_DELAY_MS = 280

type DailyJson = {
	date?: string
	title?: string
	body?: string
}

type LanguageCode = 'en' | 'fi' | 'ru'

const UI_TEXT: Record<LanguageCode, {
	appTitle: string
	languageLabel: string
	languageNames: Record<LanguageCode, string>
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
}> = {
	en: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Language',
		languageNames: { en: 'English', fi: 'Finnish', ru: 'Russian' },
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
	},
	fi: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Kieli',
		languageNames: { en: 'Englanti', fi: 'Suomi', ru: 'Venäjä' },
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
	},
	ru: {
		appTitle: 'JW Daily Text',
		languageLabel: 'Язык',
		languageNames: { en: 'Английский', fi: 'Финский', ru: 'Русский' },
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
let unsubscribeEvenHubEvent: (() => void) | null = null
let activeLoadId = 0
let activeFetchController: AbortController | null = null

function isLanguageCode(value: string | null): value is LanguageCode {
	return value === 'en' || value === 'fi' || value === 'ru'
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

async function getPersistedLanguage() {
	const localLanguage = getStoredLanguage()

	try {
		const bridge = await getBridge()

		for (let attempt = 0; attempt < 5; attempt += 1) {
			const bridgeLanguage =
				(await bridge.getLocalStorage(LANGUAGE_STORAGE_KEY)) ||
				(await bridge.getLocalStorage(LEGACY_LANGUAGE_STORAGE_KEY))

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
		await Promise.all([
			bridge.setLocalStorage(LANGUAGE_STORAGE_KEY, language),
			bridge.setLocalStorage(LEGACY_LANGUAGE_STORAGE_KEY, language),
		])
	} catch (error) {
		console.warn('Could not persist language in Even App storage:', error)
	}
}

function getApiUrl(language: LanguageCode) {
	return `${API_URL}?lang=${encodeURIComponent(language)}`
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
		for (const option of Array.from(languageSelect.options)) {
			if (isLanguageCode(option.value)) {
				option.textContent = t(language).languageNames[option.value]
			}
		}
	}

	if (sourceLink) {
		sourceLink.textContent = t(language).source
		sourceLink.href = `https://www.jw.org/${language}/`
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

function wrapParagraph(paragraph: string) {
	const lines: string[] = []
	let currentLine = ''

	for (const word of paragraph.split(/\s+/)) {
		if (word.length === 0) {
			continue
		}

		if (word.length > MAX_LINE_CHARS) {
			if (currentLine.length > 0) {
				lines.push(currentLine)
				currentLine = ''
			}

			for (let index = 0; index < word.length; index += MAX_LINE_CHARS) {
				lines.push(word.slice(index, index + MAX_LINE_CHARS))
			}

			continue
		}

		const candidate =
			currentLine.length === 0 ? word : `${currentLine} ${word}`

		if (candidate.length <= MAX_LINE_CHARS) {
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

async function createTextPage(initialContent: string) {
	const bridge = await getBridge()

	if (glassesPageCreated) {
		await rebuildGlassesPage(bridge, initialContent)
		return bridge
	}

	appendPreviewLine(t().bridgeWaiting)
	appendPreviewLine(t().bridgeReady)

	const mainText = createMainTextContainer(initialContent)

	const result = await bridge.createStartUpPageContainer(
		new CreateStartUpPageContainer({
			containerTotalNum: 1,
			textObject: [mainText],
		}),
	)

	appendPreviewLine(`${t().pageCreateResult}: ${result}`)

	if (result !== 0) {
		const rebuilt = await bridge.rebuildPageContainer(
			new RebuildPageContainer({
				containerTotalNum: 1,
				textObject: [createMainTextContainer(initialContent)],
			}),
		)

		appendPreviewLine(
			`${t().pageRebuild}: ${rebuilt ? t().success : t().failed}`,
		)

		glassesPageCreated = rebuilt
	} else {
		glassesPageCreated = true
	}

	return bridge
}

async function updateGlassesText(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	content: string,
) {
	const success = await bridge.textContainerUpgrade(
		new TextContainerUpgrade({
			containerID: CONTAINER_ID,
			containerName: CONTAINER_NAME,
			contentOffset: 0,
			contentLength: byteLength(content),
			content,
		}),
	)

	appendPreviewLine(`${t().textUpdate}: ${success ? t().success : t().failed}`)
}

async function rebuildGlassesPage(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	content: string,
) {
	const rebuilt = await bridge.rebuildPageContainer(
		new RebuildPageContainer({
			containerTotalNum: 1,
			textObject: [createMainTextContainer(content)],
		}),
	)

	appendPreviewLine(`${t().pageRebuildAction}: ${rebuilt ? t().success : t().failed}`)

	if (!rebuilt) {
		await updateGlassesText(bridge, content)
	}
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

type NavigationDirection = 'forward' | 'back'
type NavigationCommand =
	| { direction: NavigationDirection; delayed: boolean }
	| { direction: 'none'; delayed: false }

function isUntypedInteraction(event: unknown, eventType: unknown) {
	return (
		(eventType === undefined || eventType === null) &&
		getRawEventKind(event) !== 'unknown'
	)
}

function getNavigationCommand(event: unknown): NavigationCommand {
	const eventType = getEventType(event)

	if (
		isEventType(eventType, OsEventTypeList.DOUBLE_CLICK_EVENT) ||
		isEventType(eventType, OsEventTypeList.SCROLL_TOP_EVENT)
	) {
		return { direction: 'back', delayed: false }
	}

	if (
		isEventType(eventType, OsEventTypeList.FOREGROUND_ENTER_EVENT) ||
		isEventType(eventType, OsEventTypeList.FOREGROUND_EXIT_EVENT) ||
		isEventType(eventType, OsEventTypeList.SYSTEM_EXIT_EVENT) ||
		isEventType(eventType, OsEventTypeList.ABNORMAL_EXIT_EVENT)
	) {
		return { direction: 'none', delayed: false }
	}

	if (
		isEventType(eventType, OsEventTypeList.SCROLL_BOTTOM_EVENT)
	) {
		return { direction: 'forward', delayed: false }
	}

	if (
		isEventType(eventType, OsEventTypeList.CLICK_EVENT) ||
		isUntypedInteraction(event, eventType)
	) {
		return { direction: 'forward', delayed: true }
	}

	return { direction: 'none', delayed: false }
}

async function setupPagination(
	bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>>,
	pages: string[],
) {
	let pageIndex = 0
	let pendingTapTimer: number | null = null
	let isNavigating = false
	let navigationLockedUntil = 0

	if (unsubscribeEvenHubEvent) {
		unsubscribeEvenHubEvent()
		unsubscribeEvenHubEvent = null
	}

	const clearPendingTap = () => {
		if (pendingTapTimer !== null) {
			window.clearTimeout(pendingTapTimer)
			pendingTapTimer = null
		}
	}

	const showPage = async (nextPageIndex: number) => {
		const boundedIndex = Math.max(0, Math.min(nextPageIndex, pages.length - 1))

		if (boundedIndex === pageIndex) {
			return
		}

		pageIndex = boundedIndex
		showPreview(pages[pageIndex])
		await rebuildGlassesPage(bridge, pages[pageIndex])
	}

	const commitNavigation = async (direction: NavigationDirection) => {
		if (isNavigating) {
			return
		}

		isNavigating = true
		navigationLockedUntil = Date.now() + NAVIGATION_COOLDOWN_MS

		try {
			if (direction === 'back') {
				if (pageIndex === 0) {
					await bridge.shutDownPageContainer(1)
					return
				}

				await showPage(pageIndex - 1)
				return
			}

			await showPage(pageIndex + 1)
		} finally {
			isNavigating = false
			navigationLockedUntil = Date.now() + NAVIGATION_COOLDOWN_MS
		}
	}

	unsubscribeEvenHubEvent = bridge.onEvenHubEvent((event) => {
		const now = Date.now()
		const command = getNavigationCommand(event)

		console.log(
			'EvenHub event:',
			event,
			'kind:',
			getRawEventKind(event),
			'command:',
			command,
		)

		if (
			command.direction === 'none' ||
			isNavigating ||
			(now < navigationLockedUntil &&
				!(command.direction === 'back' && pendingTapTimer !== null))
		) {
			return
		}

		if (command.direction === 'back') {
			clearPendingTap()
			navigationLockedUntil = Date.now() + NAVIGATION_COOLDOWN_MS
			void commitNavigation('back')
			return
		}

		clearPendingTap()

		if (!command.delayed) {
			navigationLockedUntil = now + NAVIGATION_COOLDOWN_MS
			void commitNavigation('forward')
			return
		}

		navigationLockedUntil =
			now + TAP_COMMIT_DELAY_MS + NAVIGATION_COOLDOWN_MS
		pendingTapTimer = window.setTimeout(() => {
			pendingTapTimer = null
			void commitNavigation('forward')
		}, TAP_COMMIT_DELAY_MS)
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
	const loadingText = `${t(language).loading} (${t(language).languageNames[language]})`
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
		const bridge = await createTextPage(pages[0])

		if (loadId !== activeLoadId) {
			return
		}

		await setupPagination(bridge, pages)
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
		const bridge = await createTextPage(pages[0])

		if (loadId !== activeLoadId) {
			return
		}

		await setupPagination(bridge, pages)
	}
}

async function main() {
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
}

main().catch((error) => {
	const message = error instanceof Error ? error.message : String(error)
	showPreview(`${t().startFailed}\n\n${message}`)
})
