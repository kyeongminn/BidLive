<template>
  <div v-if="state.dialogVisible" class="app-dialog-overlay">
    <div class="app-dialog" v-loading="state.loading">
      <div class="app-dialog-header">
        <h3>로그인</h3>
        <button class="close-btn" type="button" aria-label="닫기" @click="handleClose">&times;</button>
      </div>

      <form @submit.prevent="clickLogin">
        <div class="form-group">
          <label for="login-id">아이디</label>
          <input
            id="login-id"
            type="text"
            autocomplete="off"
            v-model="state.form.id"
            @input="validateField('id')" />
          <span v-if="errors.id" class="error">{{ errors.id }}</span>
        </div>

        <div class="form-group">
          <label for="login-password">비밀번호</label>
          <input
            id="login-password"
            type="password"
            autocomplete="off"
            v-model="state.form.password"
            @input="validateField('password')" />
          <span v-if="errors.password" class="error">{{ errors.password }}</span>
        </div>

        <div class="dialog-footer">
          <button type="submit" class="btn-primary" :disabled="!isFormValid">로그인</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { reactive, computed, watch } from 'vue'
import { useStore } from 'vuex'
import { ElMessageBox } from 'element-plus'

export default {
  name: 'LoginDialog',

  props: {
    open: {
      type: Boolean,
      default: false
    }
  },

  setup (props, { emit }) {
    const store = useStore()

    const state = reactive({
      dialogVisible: props.open,
      loading: false,
      form: {
        id: '',
        password: ''
      }
    })

    const errors = reactive({
      id: '',
      password: ''
    })

    const validateRequired = value => (value ? '' : '필수 입력 항목입니다.')

    const validateField = field => {
      errors[field] = validateRequired(state.form[field])
    }

    // 키보드 입력마다 재평가되어 로그인 버튼의 활성/비활성을 제어한다.
    const isFormValid = computed(() =>
      !validateRequired(state.form.id) && !validateRequired(state.form.password)
    )

    const clickLogin = async () => {
      if (!isFormValid.value) return

      state.loading = true
      try {
        await store.dispatch('accountStore/loginAction', {
          id: state.form.id,
          password: state.form.password
        })
        state.loading = false
        // 성공 시 토큰이 저장되고 네비게이션이 로그인 상태로 전환된다.
        handleClose()
      } catch (e) {
        // 실패 시 팝업은 유지한 채 응답의 에러 메시지를 표시한다.
        state.loading = false
        const message = (e.response && e.response.data && e.response.data.message) || '로그인에 실패하였습니다.'
        ElMessageBox.alert(message, '알림', { confirmButtonText: '확인' })
      }
    }

    const resetForm = () => {
      state.form.id = ''
      state.form.password = ''
      errors.id = ''
      errors.password = ''
      state.loading = false
    }

    const handleClose = () => {
      resetForm()
      emit('closeLoginDialog')
    }

    watch(() => props.open, newVal => {
      state.dialogVisible = newVal
      if (newVal) resetForm()
    })

    return { state, errors, isFormValid, validateField, clickLogin, handleClose }
  }
}
</script>
