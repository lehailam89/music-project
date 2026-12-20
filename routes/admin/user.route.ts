import { Router } from "express";
import { parseAvatar } from "../../middlewares/admin/avatar.middleware";
const router: Router = Router();

import * as controller from "../../controllers/admin/user.controller";

router.get("/", controller.index);
router.get("/detail/:id", controller.detail);
router.get("/edit/:id", controller.edit);
router.patch("/edit/:id", parseAvatar, controller.editPatch);

export const userRoutes: Router = router;
