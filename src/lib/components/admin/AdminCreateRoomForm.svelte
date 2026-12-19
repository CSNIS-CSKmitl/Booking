<script lang="ts">
	import { enhance } from '$app/forms';
	import { extractErrorMessage } from '#lib/error';
	import { toast } from 'svelte-sonner';

	let roomName = $state('');
	let roomLocation = $state('');
	let creatingRoom = $state(false);
</script>

<section class="rounded-xl border border-border bg-card p-4">
	<div class="mb-3">
		<h2 class="font-semibold">เพิ่มห้อง</h2>
		<p class="text-xs text-muted-foreground">ห้องใหม่จะแสดงในหน้าจองทันทีหลังบันทึก</p>
	</div>
	<form
		method="POST"
		action="?/createRoom"
		use:enhance={({ formElement }) => {
			creatingRoom = true;
			return async ({ result, update }) => {
				creatingRoom = false;
				if (result.type === 'success') {
					const msg = (result.data as any)?.message || 'เพิ่มห้องเรียบร้อยแล้ว';
					toast.success(msg);
					roomName = '';
					roomLocation = '';
					formElement.reset();
					await update({ reset: true });
				} else if (result.type === 'failure') {
					toast.error(extractErrorMessage(result.data, 'เพิ่มห้องไม่สำเร็จ'));
					await update({ reset: false });
				} else if (result.type === 'error') {
					toast.error(extractErrorMessage(result.error, 'เกิดข้อผิดพลาดในการเพิ่มห้อง'));
				} else {
					toast.error('เกิดข้อผิดพลาดในการเพิ่มห้อง');
				}
			};
		}}
		class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_0.8fr_1.5fr_auto] items-end"
	>
		<label class="grid gap-1 text-sm">
			<span>ชื่อห้อง <span class="text-rose-600">*</span></span>
			<input
				name="name"
				bind:value={roomName}
				required
				maxlength="120"
				class="h-10 rounded-lg border border-input bg-background px-3"
				placeholder="เช่น Lab3"
			/>
		</label>
		<label class="grid gap-1 text-sm">
			<span>สถานที่</span>
			<input
				name="location"
				bind:value={roomLocation}
				maxlength="160"
				class="h-10 rounded-lg border border-input bg-background px-3"
				placeholder="เช่น อาคารวิศวกรรม ชั้น 7"
			/>
		</label>
		<label class="grid gap-1 text-sm">
			<span>จำนวนที่นั่ง</span>
			<input
				name="seats"
				type="number"
				min="0"
				class="h-10 rounded-lg border border-input bg-background px-3"
				placeholder="เช่น 40"
			/>
		</label>
		<label class="grid gap-1 text-sm">
			<span>URL รูปภาพ</span>
			<input
				name="image_url"
				type="url"
				class="h-10 rounded-lg border border-input bg-background px-3"
				placeholder="https://..."
			/>
		</label>
		<button
			type="submit"
			disabled={creatingRoom}
			class="h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap cursor-pointer disabled:opacity-50"
		>
			{creatingRoom ? 'กำลังเพิ่ม...' : 'เพิ่มห้อง'}
		</button>
	</form>
</section>
