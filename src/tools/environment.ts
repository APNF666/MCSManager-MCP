import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const environmentTool: ToolDef = {
  name: "environment",
  title: "Docker environment management",
  description:
    "Manage Docker images/containers/network modes on daemons. Admin permission required. " +
    "Actions: images, containers, network_modes, progress, image_platforms, dockerhub_image_platforms (read queries), " +
    "create_image (write), delete_image (destructive).",
  actions: {
    images: action(
      "read",
      "List Docker images on a daemon.",
      objectSchema({ daemonId: z.string().min(1) }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/environment/image", query: args, timeoutMs: 60000 })
    ),
    containers: action(
      "read",
      "List containers on a daemon.",
      objectSchema({ daemonId: z.string().min(1) }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/environment/containers",
          query: args,
          timeoutMs: 60000
        })
    ),
    network_modes: action(
      "read",
      "List available Docker network modes on a daemon.",
      objectSchema({ daemonId: z.string().min(1) }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/environment/networkModes",
          query: args,
          timeoutMs: 60000
        })
    ),
    progress: action(
      "read",
      "Get Docker image creation progress on a daemon.",
      objectSchema({ daemonId: z.string().min(1) }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/environment/progress",
          query: args,
          timeoutMs: 60000
        })
    ),
    image_platforms: action(
      "read",
      "Get supported platforms for an image via the daemon.",
      objectSchema({
        daemonId: z.string().min(1),
        imageName: z.string().min(1)
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/environment/image_platforms",
          query: { daemonId: args.daemonId },
          body: { imageName: args.imageName },
          timeoutMs: 60000
        })
    ),
    dockerhub_image_platforms: action(
      "read",
      "Get supported platforms for a Docker Hub/registry image via Panel proxy.",
      objectSchema({ imageName: z.string().min(1) }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/environment/dockerhub_image_platforms",
          body: { imageName: args.imageName },
          timeoutMs: 60000
        })
    ),
    create_image: action(
      "write",
      "Create/build a Docker image on a daemon.",
      objectSchema({
        daemonId: z.string().min(1),
        config: anyObject.describe("Daemon environment/new_image config (image name, platform, tag, etc.)")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/environment/image",
          query: { daemonId: args.daemonId },
          body: args.config,
          timeoutMs: 120000
        })
    ),
    delete_image: action(
      "destructive",
      "Delete a Docker image on a daemon.",
      objectSchema({
        daemonId: z.string().min(1),
        imageId: z.string().min(1)
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "DELETE",
          path: "/environment/image",
          query: args,
          timeoutMs: 120000
        })
    )
  }
};
