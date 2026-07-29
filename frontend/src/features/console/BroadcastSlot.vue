<script setup lang="ts">
// 송출 프리뷰 카드 (와이어프레임 console 우측).
// 프리뷰 본체는 FE2가 `features/live/media/PublisherPreview.vue`로 제공하고 여기서 꽂기만 한다
// (docs/02 「console 담당」 확정). 상대 소유 컴포넌트라 import만 하고 내부는 수정하지 않는다.
//
// ⚠️ 카메라·마이크 토글은 PublisherPreview가 자체적으로 갖고 있다 — 여기서 또 만들지 말 것.
//    예전에 이 파일에 껍데기 버튼 2개가 disabled로 남아 있었는데, 프리뷰를 꽂으면 중복이라 지웠다.
import PublisherPreview from '@/features/live/media/PublisherPreview.vue'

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
    <!-- FE2 제공 프리뷰. 카메라·마이크 토글도 이 컴포넌트 안에 있다 -->
    <div class="mb-3">
      <PublisherPreview />
    </div>

    <!--
      대기일 때만 — 시작 전 점검. 방송이 이미 돌고 있으면 알려줄 이유가 없다.
      ⚠️ 카메라·마이크 항목은 여기 두지 않는다. 하드코딩 ✓라 권한을 거부해도 "연결됨"이 떠서
         프리뷰가 붙은 지금은 화면이 스스로와 모순된다. 그 두 상태는 PublisherPreview가 진짜로 표시한다.
    -->
    <ul v-if="state === 'wait'" class="text-dim mt-3 flex flex-col gap-1.5 text-[12px]">
      <li><span class="text-success">✓</span> 상품 정보 등록 완료</li>
    </ul>

    <!--
      ⚠️ `<template>`으로 묶은 이유: 경고 `<p>`를 두 버튼 **사이**에 그냥 끼우면
      아래 `v-else`가 방송 종료 버튼이 아니라 그 `<p>`에 붙어버린다. 그러면 라이브 중에도
      "방 삭제하기"가 같이 뜨고(진행 중인 방을 지울 수는 없다), 확인 대기 중에는 반대로 사라진다.
      경고는 **버튼 바로 아래**에 둔다 — 예전에는 `ConsoleView` 쪽 슬롯 바깥에 있었는데,
      이 루트가 `h-full`이라 카드 높이를 다 차지해서 경고가 카드 **최하단**으로 밀렸다.
      되돌릴 수 없는 동작의 확인 문구가 버튼과 떨어져 있으면 둘의 연결이 안 읽힌다.
    -->
    <template v-if="state === 'live'">
      <button
        type="button"
        class="bg-terra text-on-dark hover:bg-terra-d mt-4 rounded-xl py-3 text-[13.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
        :disabled="pending"
        @click="emit('end')"
      >
        {{ confirming ? '한 번 더 눌러 종료' : '방송 종료' }}
      </button>
      <p v-if="confirming" class="text-red mt-2 text-[11.5px]" role="alert">
        한 번 더 누르면 방송이 종료돼요. 되돌릴 수 없습니다.
      </p>
    </template>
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
