import { createStore } from "vuex";
import accountStore from "./accountStore";
import conferenceStore from "./conferenceStore";
import menuStore from "./menuStore";
import platformInfoStore from "./platformInfoStore";

export default createStore({
  modules: {
    accountStore,
    conferenceStore,
    menuStore,
    platformInfoStore
  }
});
