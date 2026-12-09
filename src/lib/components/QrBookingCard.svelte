<script lang="ts">
	import * as Card from "$lib/components/ui/card";
	import { QrCode, HelpCircle } from "@lucide/svelte";

	interface Props {
		qrCodeDataUrl?: string;
	}

	let { qrCodeDataUrl = "" }: Props = $props();
</script>

<div class="flex flex-col gap-3">
	<!-- QR Card -->
	<Card.Root
		class="border-border bg-card p-3 text-center rounded-xl shadow-xs flex flex-col justify-between min-h-[150px]"
	>
		<Card.Header class="flex flex-col gap-1 p-0">
			<Card.Title
				class="text-foreground text-lg font-bold tracking-tight flex items-center justify-center gap-1.5 font-['IBM_Plex_Sans_Thai',sans-serif]"
			>
				ต้องการจองห้องนี้?
			</Card.Title>
			<Card.Description class="text-foreground/85 text-sm">
				สแกน QR Code ด้วยอุปกรณ์ของคุณเพื่อเข้าสู่ระบบจอง
			</Card.Description>
		</Card.Header>

		<Card.Content
			class="mx-auto rounded-lg border border-border bg-background p-2.5 shadow-xs mt-1 mb-1"
		>
			{#if qrCodeDataUrl}
				<img
					class="h-28 w-28 object-contain rounded-md invert"
					src={qrCodeDataUrl}
					alt="QR code สำหรับจองห้อง"
					loading="lazy"
					decoding="async"
				/>
			{:else}
				<div
					class="text-muted-foreground grid h-28 w-28 place-items-center rounded-md bg-muted animate-pulse text-sm font-semibold"
				>
					<QrCode
						class="h-8 w-8 text-muted-foreground/60"
					/>
				</div>
			{/if}
		</Card.Content>

		<Card.Footer class="justify-center p-0">
			<div
				class="text-xs font-bold tracking-wider text-foreground/85 uppercase"
			>
				Scan to Reserve
			</div>
		</Card.Footer>
	</Card.Root>

	<!-- Tips -->
	<Card.Root class="border-amber-500/30 bg-amber-500/10 p-4 rounded-xl">
		<Card.Header class="p-0 pb-1.5 flex flex-row items-center gap-2">
			<HelpCircle class="h-4 w-4 text-amber-400 shrink-0" />
			<Card.Title
				class="text-amber-400 text-sm font-bold tracking-wider uppercase font-['IBM_Plex_Sans_Thai',sans-serif]"
			>
				คำแนะนำเพิ่มเติม
			</Card.Title>
		</Card.Header>
<<<<<<< HEAD
		<Card.Content class="text-foreground/85 p-0 text-sm leading-relaxed">
			หากใช้ห้องเสร็จสิ้นก่อนถึงเวลาที่ได้กำหนดจองไว้ โปรดกดปุ่ม คืนห้องก่อนกำหนดเวลาที่จอง ในระบบ เพื่อสำหรับส่งต่อคิวจองห้องให้ผู้ที่มีความประสงค์ต้องการใช้ห้องคิวต่อไปได้รวดเร็วยิ่งขึ้น
=======
		<Card.Content class="text-foreground/90 p-0 text-sm font-medium leading-relaxed">
			หากใช้ห้องเสร็จสิ้นก่อนถึงเวลาที่ได้กำหนดจอง โปรด<span class="font-bold text-amber-300">กดปุ่มคืนห้อง</span> เพื่อส่งต่อคิวถัดไป
>>>>>>> 606882e9edcd13d035b8e0f0d317bba09f24821d
		</Card.Content>
	</Card.Root>
</div>
