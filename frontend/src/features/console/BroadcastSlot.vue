<script setup lang="ts">
// 송출 프리뷰 자리 (와이어프레임 console 우측 카드).
// 실제 OpenVidu 연결·스트림 바인딩은 FE2(`features/live/media/`)가 채운다 — 여기서는 자리와
// 컨트롤 껍데기만 둔다. 이 파일 자체는 FE1 소유이고 FE2 코드를 수정하지 않는다.
defineProps<{
  state: 'wait' | 'live'
  pending: boolean
  /** 한 번 눌러 확인 대기 중 — 되돌릴 수 없는 동작이라 라벨로도 단계를 드러낸다 */
  confirming?: boolean
  /** ROOM-04 방 삭제 확인 대기 중. 액션 줄의 "방 삭제"와 같은 composable을 공유한다 */
  deleteConfirming?: boolean
  deletePending?: boolean
}>()

const emit = defineEmits<{ end: []; delete: [] }>()
</script>

<template>
  <div class="flex h-full flex-col">
    <!-- FE2 슬롯: 여기에 송출 <video>가 들어온다 -->
    <div
      class="bg-stage mb-3 flex h-[150px] items-center justify-center overflow-hidden rounded-xl"
    >
      <span
        class="text-on-dark-dim border-on-dark-dim rounded-lg border border-dashed px-3 py-2 font-mono text-[12px]"
      >
        내 송출 미리보기
      </span>
    </div>

    <div class="flex gap-2">
      <button
        type="button"
        class="border-line text-dim flex-1 rounded-lg border py-2.5 text-[13px] transition disabled:cursor-not-allowed disabled:opacity-45"
        disabled
        title="준비 중"
      >
        카메라
      </button>
      <button
        type="button"
        class="border-line text-dim flex-1 rounded-lg border py-2.5 text-[13px] transition disabled:cursor-not-allowed disabled:opacity-45"
        disabled
        title="준비 중"
      >
        마이크
      </button>
    </div>

    <!-- 대기일 때만 — 시작 전 점검. 방송이 이미 돌고 있으면 알려줄 이유가 없다 -->
    <ul v-if="state === 'wait'" class="text-dim mt-3 flex flex-col gap-1.5 text-[12px]">
      <li><span class="text-success">✓</span> 카메라 연결됨</li>
      <li><span class="text-success">✓</span> 마이크 입력 감지됨</li>
      <li><span class="text-success">✓</span> 상품 정보 등록 완료</li>
    </ul>

    <button
      v-if="state === 'live'"
      type="button"
      class="bg-terra text-on-dark hover:bg-terra-d mt-4 rounded-xl py-3 text-[13.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
      :disabled="pending"
      @click="emit('end')"
    >
      {{ confirming ? '한 번 더 눌러 종료' : '방송 종료' }}
    </button>
    <button
      v-else
      type="button"
      class="mt-4 rounded-xl border py-3 text-[13.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
      :class="deleteConfirming ? 'border-red text-red' : 'border-line text-dim'"
      :disabled="deletePending"
      @click="emit('delete')"
    >
      {{ deleteConfirming ? '한 번 더 누르면 삭제' : '방 삭제하기' }}
    </button>
  </div>
</template>
