// 공용 입력 필드 유효성 체크 함수 모음

const REQUIRED_MESSAGE = "필수 입력 항목입니다.";
const MAX_LENGTH_30_MESSAGE = "최대 30자까지 입력 가능합니다.";

// 소속 / 직책 / 이름 - 필수 아님, 30자까지
function validateOptionalText30(value) {
  if (value && value.length > 30) {
    return MAX_LENGTH_30_MESSAGE;
  }
  return "";
}

// 아이디 - 16자까지, 중복되지 않아야 함
function validateUserId(value, { duplicated } = {}) {
  if (!value) {
    return REQUIRED_MESSAGE;
  }
  if (value.length > 16) {
    return "최대 16자까지 입력 가능합니다.";
  }
  if (duplicated) {
    return "이미 존재하는 아이디입니다.";
  }
  return "";
}

// 비밀번호 - 최소 9자, 최대 16자, 영문+숫자+특문 조합
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;

function validatePassword(value) {
  if (!value) {
    return REQUIRED_MESSAGE;
  }
  if (value.length < 9) {
    return "최소 9글자 입력해야 합니다.";
  }
  if (value.length > 16) {
    return "최대 30자까지 입력 가능합니다.";
  }
  if (!PASSWORD_PATTERN.test(value)) {
    return "비밀번호는 영문, 숫자, 특수문자가 조합되어야 합니다.";
  }
  return "";
}

// 비밀번호 확인 - 비밀번호와 일치해야 함
function validatePasswordConfirm(value, password) {
  if (!value) {
    return REQUIRED_MESSAGE;
  }
  if (value !== password) {
    return "비밀번호가 일치하지 않습니다.";
  }
  return "";
}

// 로그인 아이디 / 비밀번호 - 필수 입력
function validateRequired(value) {
  if (!value) {
    return REQUIRED_MESSAGE;
  }
  return "";
}

export {
  validateOptionalText30,
  validateUserId,
  validatePassword,
  validatePasswordConfirm,
  validateRequired
};
