<script lang="ts">
	import './layout.css';
	import { version } from '$app/env';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import { AnnouncementCenter, InvalidRolePage, Topbar } from '#lib/components/layout';
	import { ModeWatcher } from 'mode-watcher';
	import { Toaster } from '#lib/components/ui/sonner';
	import { toast } from 'svelte-sonner';
	import { initGlobalUiFeedback } from '#lib/ui-feedback';
	import { LegalConsent } from '#lib/components/legal';
	import type { LayoutData } from './$types';
	import type { Snippet } from 'svelte';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
	let cleanPath = $derived(page.url.pathname.replace(/\/$/, '') || '/');
	let isLegalPage = $derived(['/privacy', '/terms'].includes(cleanPath));
	let isPublicKiosk = $derived(
		cleanPath === '/login' ||
			isLegalPage ||
			cleanPath.startsWith('/dashboard/') ||
			cleanPath.startsWith('/room'),
	);
	let isInvalidRole = $derived(Boolean(data.user?.hasInvalidRole && !isPublicKiosk));

	$effect(() => initGlobalUiFeedback((msg) => toast.error(msg)));

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<ModeWatcher defaultMode="light" />
<Toaster position="top-center" richColors />
{#if !page.url.pathname.startsWith('/dashboard/') && !page.url.pathname.startsWith('/room') && !isInvalidRole}
	<AnnouncementCenter />
{/if}

<!-- <Topbar /> -->
<div class="flex min-h-screen flex-col">
	<div class="flex-1">
		{#if isInvalidRole}
			<InvalidRolePage email={data.user?.email ?? ''} roles={data.user?.roles ?? []} />
		{:else}
			{#key page.url.pathname}
				<div class="animate-page-enter">{@render children()}</div>
			{/key}
		{/if}
	</div>
	<footer class="border-t border-border bg-background px-4 py-3 text-center text-[11px] text-muted-foreground">
        <span>© {new Date().getFullYear()} · <a href="https://github.com/techasit5415" target="_blank" rel="noopener noreferrer" class="hover:text-foreground hover:underline">นาย เตชสิทธิ์ วาณิชภัทรกุล</a> · <span class="font-mono tabular-nums" title="Semantic Versioning: MAJOR.MINOR.PATCH">v{version}</span></span>
		<nav aria-label="นโยบายและข้อกำหนด" class="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-0">
		  <a href="/privacy" class="inline-flex min-h-7 items-center underline underline-offset-4 hover:text-foreground">นโยบายความเป็นส่วนตัว</a>
		  <a href="/terms" class="inline-flex min-h-7 items-center underline underline-offset-4 hover:text-foreground">ข้อกำหนดการใช้งาน</a>
		</nav>
	</footer>
  <LegalConsent userId={data.user?.id ?? null} enabled={!isLegalPage} />
</div>
