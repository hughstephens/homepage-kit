import info from "./build-info.json";
export default {
  fetch() {
    return Response.json({ site: "spike-build-site", ...info });
  },
};
