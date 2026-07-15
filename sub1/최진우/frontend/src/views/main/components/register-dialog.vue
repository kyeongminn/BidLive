<template>
  <div v-if="state.dialogVisible" class="app-dialog-overlay">
    <div class="app-dialog" v-loading="state.loading">
      <div class="app-dialog-header">
        <h3>회원가입</h3>
        <button class="close-btn" type="button" aria-label="닫기" @click="handleClose">&times;</button>
      </div>

      <form @submit.prevent="clickRegister">
        <div class="form-group">
          <label for="register-department">소속</label>
          <input
            id="register-department"
            type="text"
            autocomplete="off"
            v-model="state.form.department"
            @input="validateField('department')" />
          <span v-if="errors.department" class="error">{{ errors.department }}</span>
        </div>

        <div class="form-group">
          <label for="register-position">직책</label>
          <input
            id="register-position"
            type="text"
            autocomplete="off"
            v-model="state.form.position"
            @input="validateField('position')" />
          <span v-if="errors.position" class="error">{{ errors.position }}</span>
        </div>

        <div class="form-group">
          <label for="register-name">이름</label>
          <input
            id="register-name"
            type="text"
            autocomplete="off"
            v-model="state.form.name"
            @input="validateField('name')" />
          <span v-if="errors.name" class="error">{{ errors.name }}</span>
        </div>

        <div class="form-group">
          <label for="register-id">아이디</label>
          <div class="input-with-button">
            <input
              id="register-id"
              type="text"
              autocomplete="off"
              v-model="state.form.id"
              @input="onIdInput" />
            <button
              type="button"
              class="btn-secondary"
              :disabled="!canCheckId"
              @click="clickCheckDuplicatedId">중복 확인</button>
          </div>
          <span v-if="errors.id" class="error">{{ errors.id }}</span>
          <span v-else-if="state.idChecked" class="success">사용 가능한 아이디입니다.</span>
        </div>

        <div class="form-group">
          <label for="register-password">비밀번호</label>
          <input
            id="register-password"
            type="password"
            autocomplete="new-password"
            v-model="state.form.password"
            @input="onPasswordInput" />
          <span v-if="errors.password" class="error">{{ errors.password }}</span>
        </div>

        <div class="form-group">
          <label for="register-password-check">비밀번호 확인</label>
          <input
            id="register-password-check"
            type="password"
            autocomplete="new-password"
            v-model="state.form.passwordCheck"
            @input="validateField('passwordCheck')" />
          <span v-if="errors.passwordCheck" class="error">{{ errors.passwordCheck }}</span>
        </div>

        <div class="dialog-footer">
          <button type="submit" class="btn-primary" :disabled="!isFormValid">가입하기</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { reactive, computed, watch } from 'vue'
import { useStore } from 'vuex'
import { ElMessageBox } from 'element-plus'
import { requestCheckDuplicatedId } from '@/common/api/accountAPI'

const MAX_TEXT_LENGTH = 30
const MAX_ID_LENGTH = 16
const MIN_PASSWORD_LENGTH = 9
const MAX_PASSWORD_LENGTH = 16
// 영문 + 숫자 + 특수문자 조합
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/

export default {
  name: 'RegisterDialog',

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
      // 아이디 중복 확인을 통과했는지 여부. 아이디가 바뀌면 다시 확인해야 한다.
      idChecked: false,
      form: {
        department: '',
        position: '',
        name: '',
        id: '',
        password: '',
        passwordCheck: ''
      }
    })

    const errors = reactive({
      department: '',
      position: '',
      name: '',
      id: '',
      password: '',
      passwordCheck: ''
    })

    // 소속/직책/이름은 필수가 아니며 30자 제한만 검사한다.
    const validateOptionalText = value => {
      if (value && value.length > MAX_TEXT_LENGTH) {
        return `최대 ${MAX_TEXT_LENGTH}자까지 입력 가능합니다.`
      }
      return ''
    }

    const validateId = value => {
      if (!value) return '필수 입력 항목입니다.'
      if (value.length > MAX_ID_LENGTH) return `최대 ${MAX_ID_LENGTH}자까지 입력 가능합니다.`
      return ''
    }

    const validatePassword = value => {
      if (!value) return '필수 입력 항목입니다.'
      if (value.length < MIN_PASSWORD_LENGTH) return `최소 ${MIN_PASSWORD_LENGTH}글자 입력해야 합니다.`
      if (value.length > MAX_PASSWORD_LENGTH) return `최대 ${MAX_PASSWORD_LENGTH}자까지 입력 가능합니다.`
      if (!PASSWORD_PATTERN.test(value)) return '비밀번호는 영문, 숫자, 특수문자가 조합되어야 합니다.'
      return ''
    }

    const validatePasswordCheck = value => {
      if (!value) return '필수 입력 항목입니다.'
      if (value !== state.form.password) return '비밀번호가 일치하지 않습니다.'
      return ''
    }

    const validateField = field => {
      switch (field) {
        case 'department':
        case 'position':
        case 'name':
          errors[field] = validateOptionalText(state.form[field])
          break
        case 'id':
          errors.id = validateId(state.form.id)
          break
        case 'password':
          errors.password = validatePassword(state.form.password)
          break
        case 'passwordCheck':
          errors.passwordCheck = validatePasswordCheck(state.form.passwordCheck)
          break
      }
    }

    const onIdInput = () => {
      // 아이디를 수정하면 이전 중복 확인 결과는 무효가 된다.
      state.idChecked = false
      validateField('id')
    }

    const onPasswordInput = () => {
      validateField('password')
      // 비밀번호가 바뀌면 확인 필드도 다시 검사한다.
      if (state.form.passwordCheck) validateField('passwordCheck')
    }

    // 중복 확인 버튼은 아이디 형식이 유효할 때만 누를 수 있다.
    const canCheckId = computed(() => !validateId(state.form.id) && !state.loading)

    const isFormValid = computed(() =>
      !validateOptionalText(state.form.department) &&
      !validateOptionalText(state.form.position) &&
      !validateOptionalText(state.form.name) &&
      !validateId(state.form.id) &&
      state.idChecked &&
      !validatePassword(state.form.password) &&
      !validatePasswordCheck(state.form.passwordCheck)
    )

    const clickCheckDuplicatedId = async () => {
      state.loading = true
      try {
        const response = await requestCheckDuplicatedId(state.form.id)
        if (response.data.duplicated) {
          state.idChecked = false
          errors.id = '이미 존재하는 아이디입니다.'
        } else {
          state.idChecked = true
          errors.id = ''
        }
      } catch (e) {
        state.idChecked = false
        errors.id = '아이디 중복 확인에 실패하였습니다.'
      } finally {
        state.loading = false
      }
    }

    const clickRegister = async () => {
      if (!isFormValid.value) return

      state.loading = true
      try {
        await store.dispatch('accountStore/registerAction', {
          id: state.form.id,
          password: state.form.password,
          name: state.form.name,
          department: state.form.department,
          position: state.form.position
        })
        state.loading = false
        handleClose()
        ElMessageBox.alert('회원가입이 완료되었습니다.', '알림', { confirmButtonText: '확인' })
      } catch (e) {
        // 실패 시 팝업은 유지한 채 메시지만 표시한다.
        state.loading = false
        ElMessageBox.alert('회원가입에 실패하였습니다.', '알림', { confirmButtonText: '확인' })
      }
    }

    const resetForm = () => {
      Object.keys(state.form).forEach(key => { state.form[key] = '' })
      Object.keys(errors).forEach(key => { errors[key] = '' })
      state.idChecked = false
      state.loading = false
    }

    const handleClose = () => {
      resetForm()
      emit('closeRegisterDialog')
    }

    watch(() => props.open, newVal => {
      state.dialogVisible = newVal
      if (newVal) resetForm()
    })

    return {
      state,
      errors,
      canCheckId,
      isFormValid,
      validateField,
      onIdInput,
      onPasswordInput,
      clickCheckDuplicatedId,
      clickRegister,
      handleClose
    }
  }
}
</script>

<style scoped>
.input-with-button {
  display: flex;
  gap: 8px;
}
.input-with-button input {
  flex: 1;
}
.success {
  color: #67c23a;
  font-size: 12px;
  margin-top: 5px;
  display: block;
}
</style>
