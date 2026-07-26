<script setup lang="ts">
// MEM-02 마이페이지 「지금 할 일」 패널 — 와이어프레임 mypage의 `todo` 패널.
//
// 판정은 서버가 한다. 「내 거래 할 일 조회」가 `deal.status` + 내 거래 역할로 계산해
// **내가 지금 처리해야 하는 것만** 내려주므로, 화면은 role·dealStatus 조합을 다시 따지지 않는다.
// 정렬(오래 묵은 것 먼저)도 서버 순서를 그대로 쓴다.
//
// 조회는 `MyPageView`가 한다 — 탭 배지(`todoN`)가 **탭을 열지 않아도** 개수를 보여야 해서,
// 이 패널이 자체 조회하면 배지가 늦게 뜬다. 여기서는 받은 것을 그리기만 한다.
//
// ⚠️ `actionPath`(`/deals/300/address` 등)에 대응하는 FE 라우트가 아직 없다.
//    링크로 걸면 404라서 이번에는 문구만 보여준다 — 이동은 거래 화면이 생길 때 붙인다.
import { computed } from 'vue'
import type { DealTodo } from '@/shared/api/deals'
import { dealStatusLabel } from '@/shared/lib/dealStatus'
import { formatPoint } from '@/shared/lib/point'

const props = defineProps<{
  items: DealTodo[]
  pending: boolean
  loadError: string | null
}>()

const isEmpty = computed(() => props.items.length === 0)

/** 자동 확정까지 남은 날. 수령 대기 건에만 값이 있다 */
function autoConfirmNote(todo: DealTodo): string {
  if (todo.autoConfirmAt === null) return ''
  const remainMs = Date.parse(todo.autoConfirmAt) - Date.now()
  if (Number.isNaN(remainMs)) return ''
  if (remainMs <= 0) return '곧 자동 구매 확정돼요'
  const days = Math.ceil(remainMs / (24 * 60 * 60 * 1000))
  return `${days}일 뒤 자동 구매 확정돼요`
}
</script>

<template>
  <div>
    <p v-if="pending" class="text-faint py-8 text-center text-[13px]">불러오는 중이에요…</p>
    <p v-else-if="loadError" class="text-red py-8 text-center text-[13px]" role="alert">
      {{ loadError }}
    </p>
    <p v-else-if="isEmpty" class="text-faint py-8 text-center text-[13px]">
      진행 중인 거래가 없어요.
    </p>

    <ul v-else class="flex flex-col gap-2.5">
      <li
        v-for="todo in items"
        :key="todo.dealId"
        class="border-line bg-surface rounded-2xl border px-4.5 py-4"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <!-- 내 역할에 따라 할 일의 성격이 다르다 (구매자는 받는 쪽, 판매자는 보내는 쪽) -->
              <span
                class="flex-none rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                :class="
                  todo.role === 'BUYER'
                    ? 'bg-terra-tint text-terra-tint-text'
                    : 'bg-slate-tint text-slate-tint-text'
                "
              >
                {{ todo.role === 'BUYER' ? '구매' : '판매' }}
              </span>
              <p class="text-ink truncate text-[14px] font-semibold">{{ todo.productTitle }}</p>
            </div>
            <p class="text-dim mt-1.5 text-[12px]">{{ todo.actionDescription }}</p>
            <p v-if="autoConfirmNote(todo)" class="text-faint mt-1 text-[11.5px]">
              {{ autoConfirmNote(todo) }}
            </p>
          </div>

          <!-- 서버가 준 문구를 그대로 쓴다. 이동 경로는 거래 화면이 생길 때 연결한다 -->
          <span
            class="bg-terra text-on-dark flex-none rounded-full px-3 py-1.5 text-[11.5px] font-semibold"
          >
            {{ todo.actionLabel }}
          </span>
        </div>

        <div class="border-line mt-3 flex items-center justify-between border-t pt-2.5 text-[12px]">
          <span class="text-faint">{{ dealStatusLabel(todo.dealStatus) }}</span>
          <span class="text-ink font-semibold tabular-nums">{{
            formatPoint(todo.finalPrice)
          }}</span>
        </div>
      </li>
    </ul>
  </div>
</template>
