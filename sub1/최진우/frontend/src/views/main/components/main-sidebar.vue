<template>
  <div class="main-sidebar" :style="{ width: width }">
    <div class="hide-on-small">
      <ul class="menu-vertical">
        <li
          v-for="(item, index) in state.menuItems"
          :key="item.key"
          :class="{ active: item.key === state.activeMenuName }"
          @click="menuSelect(index)">
          <i v-if="item.icon" :class="['ic', item.icon]"></i>
          <span>{{ item.title }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
import { reactive, computed } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'

export default {
  name: 'MainSidebar',

  props: {
    width: {
      type: String,
      default: '240px'
    }
  },

  setup() {
    const store = useStore()
    const router = useRouter()

    const state = reactive({
      // 비로그인 상태에서는 홈 메뉴만 노출된다. (menuStore 에서 필터링)
      menuItems: computed(() => {
        const menuItems = store.getters['menuStore/getMenus']
        return Object.keys(menuItems).map(key => ({
          key,
          icon: menuItems[key].icon,
          title: menuItems[key].name
        }))
      }),
      activeMenuName: computed(() => store.getters['menuStore/getActiveMenuName'])
    })

    const menuSelect = (index) => {
      const item = state.menuItems[index]
      if (!item) return

      if (item.key === 'logout') {
        store.dispatch('accountStore/logoutAction')
        return
      }

      store.commit('menuStore/setMenuActiveMenuName', item.key)
      router.push({ name: item.key })
    }

    return { state, menuSelect }
  }
}
</script>

<style>
.main-sidebar {
  padding: 10px;
  background-color: #f5f5f5;
}

.main-sidebar .hide-on-small {
  height: 100%;
  width: 100%;
}

.menu-vertical {
  list-style: none;
  padding: 0;
  margin: 0;
  height: 100%;
  overflow-y: auto;
}

.menu-vertical li {
  padding: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  border-radius: 4px;
}

.menu-vertical li.active {
  background-color: #409eff;
  color: white;
}

.menu-vertical li .ic {
  margin-right: 10px;
}
</style>
