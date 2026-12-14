<script lang="ts">
	import { page } from '$app/state';
	import {
		AlertTriangle,
		ArrowLeft,
		Check,
		Copy,
		Home,
		RefreshCw,
		ShieldAlert,
		FileQuestion
	} from '@lucide/svelte';

	const status = $derived(page.status);
	const errorInfo = $derived(page.error);

	const heading = $derived.by(() => {
		if (status === 404) return 'ไม่พบหน้าที่คุณต้องการ';
		if (status === 401) return 'กรุณาเข้าสู่ระบบ';
		if (status === 403) return 'ไม่มีสิทธิ์เข้าถึงหน้านี้';
		if (status >= 500) return 'เกิดข้อผิดพลาดภายในระบบ';
		return 'ไม่สามารถดำเนินการตามคำขอได้';
	});

	const message = $derived.by(() => {
		const raw = errorInfo?.message;
		if (typeof raw === 'string' && raw.trim() && raw.trim() !== '[object Object]') {
			return raw.trim();
		}
		if (status === 404) return 'ลิงก์อาจถูกย้าย ลบออก หรือพิมพ์ URL ไม่ถูกต้อง';
		if (status === 403) return 'บัญชีของคุณไม่มีสิทธิ์ใช้งานส่วนนี้';
		if (status === 401) return 'กรุณาเข้าสู่ระบบด้วยบัญชีสถาบันก่อนดำเนินการต่อ';
		return 'ระบบไม่สามารถประมวลผลคำขอนี้ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';
	});

	const errorCode = $derived(errorInfo?.code);
	const requestId = $derived(errorInfo?.requestId);

	let copied = $state(false);

	async function copyRequestId() {
		if (!requestId || typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(requestId);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch (err) {
			console.warn('[error page] Failed to copy requestId:', err);
		}
	}

	function goBack() {
		if (typeof window !== 'undefined' && window.history.length > 1) {
			window.history.back();
		} else if (typeof window !== 'undefined') {
			window.location.assign('/');
		}
	}

	function retry() {
		if (typeof window !== 'undefined') {
			window.location.reload();
		}
	}
</script>

<svelte:head>
	<title>{status} — {heading} | Booking</title>
</svelte:head>

<div class="flex min-h-[calc(100dvh-5rem)] w-full items-center justify-center bg-background px-4 py-10 text-foreground font-['IBM_Plex_Sans_Thai','Inter',sans-serif] antialiased">
	<div class="w-full max-w-lg">
		<div class="rounded-xl border border-border bg-card p-6 sm:p-8 shadow-sm">
			<div class="flex flex-col items-center text-center">
				<div
					class="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-muted/60 text-indigo-600 dark:text-indigo-400"
				>
					{#if status === 404}
						<FileQuestion class="h-7 w-7" />
					{:else if status === 401 || status === 403}
						<ShieldAlert class="h-7 w-7 text-amber-600 dark:text-amber-400" />
					{:else}
						<AlertTriangle class="h-7 w-7 text-rose-600 dark:text-rose-400" />
					{/if}
				</div>

				<div class="flex flex-wrap items-center justify-center gap-2">
					<span class="inline-flex items-center rounded-md border border-border bg-muted px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-foreground">
						HTTP {status}
					</span>
					{#if errorCode}
						<span class="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
							{errorCode}
						</span>
					{/if}
				</div>

				<h1 class="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-foreground">
					{heading}
				</h1>
				<p class="mt-2 text-sm leading-relaxed text-muted-foreground break-words max-w-md">
					{message}
				</p>
			</div>

			{#if requestId}
				<div class="mt-6 flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
					<div class="min-w-0">
						<span class="text-muted-foreground">รหัสอ้างอิงคำขอ:</span>
						<code class="ml-1.5 font-mono font-semibold text-foreground select-all break-all">{requestId}</code>
					</div>
					<button
						type="button"
						onclick={copyRequestId}
						class="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
						title="คัดลอก Request ID"
					>
						{#if copied}
							<Check class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
							<span>คัดลอกแล้ว</span>
						{:else}
							<Copy class="h-3.5 w-3.5 text-muted-foreground" />
							<span>คัดลอก</span>
						{/if}
					</button>
				</div>
			{/if}

			<div class="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
				<a
					href="/"
					class="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors shadow-xs"
				>
					<Home class="h-4 w-4" />
					<span>หน้าหลัก</span>
				</a>
				<button
					type="button"
					onclick={goBack}
					class="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card hover:bg-accent px-4 py-2.5 text-sm font-semibold text-foreground transition-colors cursor-pointer"
				>
					<ArrowLeft class="h-4 w-4" />
					<span>ย้อนกลับ</span>
				</button>
				<button
					type="button"
					onclick={retry}
					class="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card hover:bg-accent px-4 py-2.5 text-sm font-semibold text-foreground transition-colors cursor-pointer"
				>
					<RefreshCw class="h-4 w-4" />
					<span>ลองใหม่</span>
				</button>
			</div>
		</div>
	</div>
</div>
