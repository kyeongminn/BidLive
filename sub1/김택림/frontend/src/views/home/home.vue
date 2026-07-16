<template>
  <el-scrollbar class="infinite-list" @scroll="handleScroll">
    <ul class="infinite-list-content">
      <li v-for="i in state.count" :key="i" class="infinite-list-item" @click="clickConference(i)">
        <conference />
      </li>
    </ul>
  </el-scrollbar>
</template>

<script>
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import Conference from './components/conference'

export default {
  name: 'HomeView',
  components: { Conference },
  setup() {
    const router = useRouter()
    const state = reactive({ count: 12 })
    const load = () => { state.count += 4 }
    const handleScroll = ({ scrollTop, scrollHeight, clientHeight }) => {
      if (scrollTop + clientHeight >= scrollHeight - 10) load()
    }
    const clickConference = conferenceId => router.push({ name: 'conference-detail', params: { conferenceId } })
    return { state, load, handleScroll, clickConference }
  }
}
</script>

<style>
.infinite-list { height: calc(100% - 35px); }
.infinite-list-content { padding-left: 0; margin: 0; list-style: none; }
.infinite-list .infinite-list-item { min-width: 335px; max-width: 25%; display: inline-block; cursor: pointer; }
@media (min-width: 701px) and (max-width: 1269px) { .infinite-list { min-width: 700px; } }
@media (min-width: 1270px) { .infinite-list { min-width: 1021px; } }
</style>
